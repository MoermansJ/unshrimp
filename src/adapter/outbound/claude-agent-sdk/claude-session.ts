import type { SDKMessage, SDKResultMessage } from "@anthropic-ai/claude-agent-sdk";
import { AgentEventKind } from "../../../usecase/port/outbound/agent-event/agent-event-kind.ts";
import type { AgentListener } from "../../../usecase/port/outbound/agent-port/agent-listener.ts";
import type { AgentSession } from "../../../usecase/port/outbound/agent-port/agent-session.ts";
import { ApprovalGate } from "./approval-gate.ts";
import type { RunQuery } from "./claude-query.ts";
import { PromptInbox } from "./prompt-inbox.ts";
import type { RunningClaude } from "./running-claude.ts";
import { spawnClaude } from "./spawn-claude.ts";
import { SdkContentBlockDeltaType } from "./sdk-message/sdk-content-block-delta-type.ts";
import { SdkContentBlockType } from "./sdk-message/sdk-content-block-type.ts";
import { SdkMessageType } from "./sdk-message/sdk-message-type.ts";
import { SdkPermissionMode } from "./sdk-message/sdk-permission-mode.ts";
import { SdkResultSubtype } from "./sdk-message/sdk-result-subtype.ts";
import { SdkStreamEventType } from "./sdk-message/sdk-stream-event-type.ts";
import { SdkToolName } from "./sdk-message/sdk-tool-name.ts";

const UNSUPPORTED_TOOLS = [SdkToolName.AskUserQuestion, SdkToolName.EnterPlanMode, SdkToolName.ExitPlanMode];
const STOPPED_EARLY = "Claude stopped before finishing its reply.";

export class ClaudeSession implements AgentSession {
  private readonly gate: ApprovalGate;
  private readonly unfinishedPrompts = new Map<string, string>();
  private readonly startedPrompts = new Set<string>();
  private claude: RunningClaude | undefined;
  private sessionId: string | undefined;
  private hasText = false;
  private isClosed = false;

  constructor(
    private readonly runQuery: RunQuery,
    private readonly listener: AgentListener,
  ) {
    this.gate = new ApprovalGate(listener.requestApproval, () => void this.claude?.query.interrupt());
  }

  send(promptId: string, text: string): void {
    this.unfinishedPrompts.set(promptId, text);
    if (this.claude === undefined) {
      this.start();
    } else {
      this.claude.inbox.push(promptId, text);
    }
  }

  async takeBack(promptId: string): Promise<boolean> {
    if (this.startedPrompts.has(promptId)) {
      return false;
    }
    const isTakenBack = (await this.claude?.query.cancelAsyncMessage?.(promptId).catch(() => false)) ?? false;
    if (isTakenBack) {
      this.unfinishedPrompts.delete(promptId);
    }
    return isTakenBack;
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
    this.claude?.end();
  }

  private start(): void {
    const abortController = new AbortController();
    const inbox = new PromptInbox();
    const query = this.runQuery({
      prompt: inbox,
      options: {
        abortController,
        canUseTool: this.gate.canUseTool,
        disallowedTools: UNSUPPORTED_TOOLS,
        env: { ...process.env, CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: "1" },
        extraArgs: { "replay-user-messages": null },
        hooks: { PreToolUse: [this.gate.beforeToolUse] },
        includePartialMessages: true,
        permissionMode: SdkPermissionMode.Default,
        spawnClaudeCodeProcess: (options) => spawnClaude(options, abortController.signal),
        ...(this.sessionId ? { resume: this.sessionId } : {}),
      },
    });
    const end = () => {
      inbox.close();
      abortController.abort();
    };
    this.claude = { query, inbox, end };
    for (const [promptId, text] of this.unfinishedPrompts) {
      inbox.push(promptId, text);
    }
    void this.read(this.claude);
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
    this.listener.onEvent({ kind: AgentEventKind.TurnEnded, failure });
    if (this.unfinishedPrompts.size > 0 && this.claude === undefined) {
      this.start();
    }
  }

  private handle(message: SDKMessage): void {
    switch (message.type) {
      case SdkMessageType.Assistant:
        this.sessionId = message.session_id;
        break;
      case SdkMessageType.User:
        if (message.uuid !== undefined && this.unfinishedPrompts.has(message.uuid)) {
          this.startedPrompts.add(message.uuid);
          this.listener.onEvent({ kind: AgentEventKind.PromptStarted, promptId: message.uuid });
        }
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
        this.hasText = false;
        this.reportBlockedActions(message);
        this.finishPrompts();
        this.listener.onEvent({ kind: AgentEventKind.TurnEnded, ...failureOf(message) });
        break;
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
      if (!this.gate.wasDeclined(denial.tool_use_id)) {
        const command = denial.tool_input.command;
        const action = typeof command === "string" ? command : denial.tool_name;
        const message = `Blocked by the Claude settings: ${action}`;
        this.listener.onEvent({ kind: AgentEventKind.ToolDenied, message });
      }
    }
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
