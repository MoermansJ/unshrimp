import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import type { SDKMessage, SDKResultMessage, SDKUserMessage } from "@anthropic-ai/claude-agent-sdk";
import { ApprovalActionKind } from "../../../domain/approval/approval-action-kind.ts";
import type { AgentSettings } from "../../../domain/settings/agent-settings.ts";
import type { ApprovalMode } from "../../../domain/settings/approval-mode.ts";
import type { EffortLevel } from "../../../domain/settings/effort-level.ts";
import type { SharedCommand } from "../../../domain/command/shared-command.ts";
import { AgentEventKind } from "../../../usecase/port/outbound/agent-event/agent-event-kind.ts";
import type { AgentListener } from "../../../usecase/port/outbound/agent-port/agent-listener.ts";
import type { AgentSession } from "../../../usecase/port/outbound/agent-port/agent-session.ts";
import { ApprovalGate } from "./approval-gate.ts";
import { ClaudeChoices } from "./claude-choices.ts";
import type { RunQuery } from "./claude-query.ts";
import { ClaudeCommands } from "./command/claude-commands.ts";
import { readCommandResult } from "./command/command-result.ts";
import { PromptInbox } from "./prompt-inbox.ts";
import type { RunningClaude } from "./running-claude.ts";
import { describeCommand } from "./shared-command/describe-command.ts";
import type { OutputStore } from "./shared-command/output-store.ts";
import { describeBlock } from "./safety-check.ts";
import { spawnClaude } from "./spawn-claude.ts";
import { SdkContentBlockDeltaType } from "./sdk-message/sdk-content-block-delta-type.ts";
import { SdkContentBlockType } from "./sdk-message/sdk-content-block-type.ts";
import { SdkDenialReason } from "./sdk-message/sdk-denial-reason.ts";
import { SdkMessageType } from "./sdk-message/sdk-message-type.ts";
import { SdkPermissionMode } from "./sdk-message/sdk-permission-mode.ts";
import { SdkResultSubtype } from "./sdk-message/sdk-result-subtype.ts";
import { SdkStreamEventType } from "./sdk-message/sdk-stream-event-type.ts";
import { SdkSystemSubtype } from "./sdk-message/sdk-system-subtype.ts";
import { SdkToolName } from "./sdk-message/sdk-tool-name.ts";

const UNSUPPORTED_TOOLS = [SdkToolName.EnterPlanMode, SdkToolName.ExitPlanMode];
const TAKE_BACK_ATTEMPTS = 5;
const TAKE_BACK_RETRY_MS = 60;
const PLAN_INSTRUCTIONS =
  "Look at what is needed with read-only actions only. Then reply with your proposal as normal text. " +
  "Do not write a plan file. You cannot leave plan mode: only the user can switch the mode.";
const STOPPED_EARLY = "Claude stopped before finishing its reply.";

export class ClaudeSession implements AgentSession {
  private readonly gate: ApprovalGate;
  private readonly commands: ClaudeCommands;
  private readonly unfinishedPrompts = new Map<string, string>();
  private readonly unsavedNotes = new Map<string, string>();
  private readonly startedPrompts = new Set<string>();
  private readonly reportedBlocks = new Set<string>();
  private readonly choices = new ClaudeChoices();
  private claude: RunningClaude | undefined;
  private hasText = false;
  private isSavingNote = false;
  private isClosed = false;

  constructor(
    private readonly runQuery: RunQuery,
    private readonly listener: AgentListener,
    private readonly outputs: OutputStore,
    private readonly projectFolder: string,
    private sessionId?: string,
  ) {
    this.commands = new ClaudeCommands((event) => listener.onEvent(event));
    this.gate = new ApprovalGate(
      projectFolder,
      this.choices,
      listener.requestApproval,
      listener.askUser,
      () => void this.claude?.query.interrupt(),
      (toolUseId, action) => {
        if (action.kind === ApprovalActionKind.Command) {
          this.commands.start(toolUseId, action.command);
        }
      },
      (toolUseId, action) => {
        if (action.kind === ApprovalActionKind.Command) {
          this.commands.expect(toolUseId, action.command);
        }
      },
    );
  }

  send(promptId: string, text: string): void {
    const { inbox } = this.running();
    this.unfinishedPrompts.set(promptId, text);
    inbox.push(promptId, text);
  }

  share(command: SharedCommand): void {
    if (this.isClosed) {
      return;
    }
    const { inbox } = this.running();
    for (const text of describeCommand(command, (output) => this.outputs.save(output))) {
      const noteId = randomUUID();
      this.unsavedNotes.set(noteId, text);
      inbox.note(noteId, text);
    }
  }

  async takeBack(promptId: string): Promise<boolean> {
    for (let attempt = 0; attempt < TAKE_BACK_ATTEMPTS && this.isWaiting(promptId); attempt += 1) {
      if (await this.claude?.query.cancelAsyncMessage?.(promptId).catch(() => false)) {
        this.unfinishedPrompts.delete(promptId);
        return true;
      }
      await sleep(TAKE_BACK_RETRY_MS);
    }
    return false;
  }

  async stop(promptId: string): Promise<void> {
    const receipt = await this.claude?.query.interrupt().catch(() => undefined);
    if (receipt?.still_queued.includes(promptId) && this.unfinishedPrompts.has(promptId)) {
      if (await this.takeBack(promptId)) {
        this.listener.onEvent({ kind: AgentEventKind.TurnEnded });
      } else {
        await this.claude?.query.interrupt().catch(() => undefined);
      }
    }
  }

  close(): void {
    this.isClosed = true;
    this.commands.endAll();
    this.claude?.end();
  }

  private isWaiting(promptId: string): boolean {
    return this.unfinishedPrompts.has(promptId) && !this.startedPrompts.has(promptId);
  }

  setMode(mode: ApprovalMode): Promise<void> {
    return this.choices.setMode(this.running().query, mode);
  }

  setModel(model: string | undefined): Promise<void> {
    return this.choices.setModel(this.running().query, model);
  }

  setEffort(effort: EffortLevel | undefined): Promise<void> {
    return this.choices.setEffort(this.running().query, effort);
  }

  readSettings(): Promise<AgentSettings> {
    return this.choices.read(this.running().query);
  }

  private running(): RunningClaude {
    this.claude ??= this.start();
    return this.claude;
  }

  private start(): RunningClaude {
    const abortController = new AbortController();
    const inbox = new PromptInbox(!this.choices.isEmpty);
    const query = this.runQuery({
      prompt: inbox,
      options: {
        abortController,
        additionalDirectories: [this.outputs.folder],
        askWhenAutoModeCannotCheck: true,
        cwd: this.projectFolder,
        canUseTool: this.gate.canUseTool,
        disallowedTools: UNSUPPORTED_TOOLS,
        env: { ...process.env, CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: "1" },
        extraArgs: { "replay-user-messages": null },
        hooks: { PreToolUse: [this.gate.beforeToolUse] },
        includePartialMessages: true,
        promptSuggestions: true,
        permissionMode: SdkPermissionMode.Default,
        planModeInstructions: PLAN_INSTRUCTIONS,
        settings: { autoMode: { classifyAllShell: true } },
        settingsDelivery: "initialize",
        systemPrompt: { type: "preset", preset: "claude_code" },
        spawnClaudeCodeProcess: (options) => spawnClaude(options, abortController.signal),
        ...(this.sessionId ? { resume: this.sessionId } : {}),
      },
    });
    const end = () => {
      inbox.close();
      abortController.abort();
    };
    for (const [noteId, text] of this.unsavedNotes) {
      inbox.note(noteId, text);
    }
    for (const [promptId, text] of this.unfinishedPrompts) {
      inbox.push(promptId, text);
    }
    if (!this.choices.isEmpty) {
      void this.choices
        .applyAgain(query)
        .catch(() => this.leaveAutoUnless(SdkPermissionMode.Default))
        .then(() => inbox.open());
    }
    const claude = { query, inbox, end };
    void this.read(claude);
    return claude;
  }

  private async read(claude: RunningClaude): Promise<void> {
    let failure = STOPPED_EARLY;
    try {
      for await (const message of claude.query) {
        if (this.isClosed) {
          return;
        }
        this.handle(message);
      }
    } catch (error) {
      failure = error instanceof Error ? error.message : String(error);
    }
    if (!this.isClosed) {
      claude.end();
      this.claude = undefined;
      this.restartAfter(failure);
    }
  }

  private restartAfter(failure: string): void {
    if (this.unfinishedPrompts.size === 0) {
      return;
    }
    this.finishPrompts();
    this.commands.endAll();
    this.listener.onEvent({ kind: AgentEventKind.TurnEnded, failure });
    if (this.unfinishedPrompts.size > 0) {
      this.running();
    }
  }

  private handle(message: SDKMessage): void {
    switch (message.type) {
      case SdkMessageType.Assistant:
        this.sessionId = message.session_id;
        this.commands.useSession(message.session_id);
        break;
      case SdkMessageType.System:
        if (message.subtype === SdkSystemSubtype.TaskStarted && message.tool_use_id !== undefined) {
          this.commands.useTask(message.tool_use_id, message.task_id);
        } else if (message.subtype === SdkSystemSubtype.Status) {
          this.leaveAutoUnless(message.permissionMode);
        } else if (
          message.subtype === SdkSystemSubtype.PermissionDenied &&
          message.decision_reason_type === SdkDenialReason.Classifier
        ) {
          this.reportBlock(message.tool_use_id, message.message);
        }
        break;
      case SdkMessageType.User:
        if (message.uuid !== undefined && this.unsavedNotes.delete(message.uuid)) {
          this.sessionId = message.session_id;
          this.isSavingNote = this.startedPrompts.size === 0;
        } else if (message.uuid !== undefined && this.unfinishedPrompts.has(message.uuid)) {
          this.startedPrompts.add(message.uuid);
          this.listener.onEvent({ kind: AgentEventKind.PromptStarted, promptId: message.uuid });
        }
        this.endActions(message);
        break;
      case SdkMessageType.StreamEvent: {
        const text = message.parent_tool_use_id ? "" : textOf(message.event, this.hasText);
        if (text) {
          this.hasText = true;
          this.listener.onEvent({ kind: AgentEventKind.Chunk, text });
        }
        break;
      }
      case SdkMessageType.Result:
        if (this.isSavingNote) {
          this.isSavingNote = false;
          break;
        }
        this.hasText = false;
        this.commands.endAll();
        this.reportBlockedActions(message);
        this.finishPrompts();
        this.listener.onEvent({ kind: AgentEventKind.TurnEnded, ...failureOf(message) });
        break;
      case SdkMessageType.PromptSuggestion:
        this.listener.onEvent({ kind: AgentEventKind.Suggestion, text: message.suggestion });
        break;
    }
  }

  private leaveAutoUnless(sdkMode: string | undefined): void {
    if (this.choices.leaveAutoUnless(sdkMode)) {
      this.listener.onEvent({ kind: AgentEventKind.AutoEnded });
    }
  }

  private reportBlock(toolUseId: string, result: string): void {
    const action = this.gate.takeCheckedAction(toolUseId);
    if (action !== undefined) {
      this.commands.forget(toolUseId);
      this.reportedBlocks.add(toolUseId);
      this.listener.onEvent({ kind: AgentEventKind.ToolDenied, message: describeBlock(action, result) });
    }
  }

  private endActions({ message, tool_use_result: output }: Pick<SDKUserMessage, "message" | "tool_use_result">): void {
    for (const block of typeof message.content === "string" ? [] : message.content) {
      if (block.type !== SdkContentBlockType.ToolResult) {
        continue;
      }
      this.gate.takeCheckedAction(block.tool_use_id);
      const changed = this.gate.takeUnaskedChange(block.tool_use_id);
      if (changed !== undefined && !block.is_error) {
        this.listener.onEvent({ kind: AgentEventKind.FileChanged, action: changed });
      }
      if (this.commands.knows(block.tool_use_id)) {
        this.commands.end(block.tool_use_id, readCommandResult(output, block.content, block.is_error ?? false));
      }
    }
  }

  private finishPrompts(): void {
    const [first] = this.unfinishedPrompts.keys();
    const finished = this.startedPrompts.size > 0 || first === undefined ? [...this.startedPrompts] : [first];
    for (const promptId of finished) {
      this.unfinishedPrompts.delete(promptId);
    }
    this.startedPrompts.clear();
  }

  private reportBlockedActions(result: SDKResultMessage): void {
    for (const denial of result.permission_denials) {
      if (!this.gate.wasDeclined(denial.tool_use_id) && !this.reportedBlocks.has(denial.tool_use_id)) {
        const command = denial.tool_input.command;
        const action = typeof command === "string" ? command : denial.tool_name;
        const message = denial.auto_mode_unchecked
          ? `Blocked because the safety check gave no answer: ${action}`
          : `Blocked by the Claude settings: ${action}`;
        this.listener.onEvent({ kind: AgentEventKind.ToolDenied, message });
      }
    }
    this.reportedBlocks.clear();
  }
}

function textOf(event: Extract<SDKMessage, { type: "stream_event" }>["event"], hasText: boolean): string {
  if (event.type === SdkStreamEventType.ContentBlockStart) {
    return hasText && event.content_block.type === SdkContentBlockType.Text ? "\n\n" : "";
  }
  if (event.type === SdkStreamEventType.ContentBlockDelta && event.delta.type === SdkContentBlockDeltaType.TextDelta) {
    return event.delta.text;
  }
  return "";
}

function failureOf(result: SDKResultMessage): { failure?: string } {
  if (result.subtype !== SdkResultSubtype.Success) {
    return { failure: result.errors.join("\n") || "Claude stopped because of an error." };
  }
  return result.is_error ? { failure: result.result } : {};
}
