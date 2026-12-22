import { query as runAgentQuery } from "@anthropic-ai/claude-agent-sdk";
import type { Options, SDKMessage, SDKResultMessage } from "@anthropic-ai/claude-agent-sdk";
import type { AgentPort } from "../../../usecase/port/outbound/agent-port/agent-port.ts";
import type { RequestApproval } from "../../../usecase/port/outbound/agent-port/request-approval.ts";
import type { AgentEvent } from "../../../usecase/port/outbound/agent-event/agent-event.ts";
import { AgentEventKind } from "../../../usecase/port/outbound/agent-event/agent-event-kind.ts";
import { ApprovalGate } from "./approval-gate.ts";
import { spawnClaude } from "./spawn-claude.ts";
import { SdkContentBlockDeltaType } from "./sdk-message/sdk-content-block-delta-type.ts";
import { SdkContentBlockType } from "./sdk-message/sdk-content-block-type.ts";
import { SdkMessageType } from "./sdk-message/sdk-message-type.ts";
import { SdkPermissionMode } from "./sdk-message/sdk-permission-mode.ts";
import { SdkResultSubtype } from "./sdk-message/sdk-result-subtype.ts";
import { SdkStreamEventType } from "./sdk-message/sdk-stream-event-type.ts";
import { SdkToolName } from "./sdk-message/sdk-tool-name.ts";

const UNSUPPORTED_TOOLS = [SdkToolName.AskUserQuestion, SdkToolName.EnterPlanMode, SdkToolName.ExitPlanMode];

type QueryFn = (params: { prompt: string; options?: Options }) => AsyncIterable<SDKMessage>;

export class ClaudeAgentGateway implements AgentPort {
  private sessionId: string | undefined;

  constructor(private readonly runQuery: QueryFn = runAgentQuery) {}

  async *sendPrompt(
    text: string,
    requestApproval: RequestApproval,
    signal: AbortSignal,
  ): AsyncIterable<AgentEvent> {
    const abortController = new AbortController();
    const abort = () => abortController.abort();
    const gate = new ApprovalGate(requestApproval, abort);
    signal.addEventListener("abort", abort, { once: true });
    if (signal.aborted) {
      abort();
    }

    let hasText = false;
    try {
      for await (const message of this.runQuery({
        prompt: text,
        options: {
          abortController,
          canUseTool: gate.canUseTool,
          disallowedTools: UNSUPPORTED_TOOLS,
          hooks: { PreToolUse: [gate.beforeToolUse] },
          includePartialMessages: true,
          permissionMode: SdkPermissionMode.Default,
          spawnClaudeCodeProcess: (options) => spawnClaude(options, abortController.signal),
          ...(this.sessionId ? { resume: this.sessionId } : {}),
        },
      })) {
        switch (message.type) {
          case SdkMessageType.Assistant:
            this.sessionId = message.session_id;
            break;
          case SdkMessageType.StreamEvent: {
            const chunk = message.parent_tool_use_id ? "" : textOf(message.event, hasText);
            if (chunk) {
              hasText = true;
              yield { kind: AgentEventKind.Chunk, text: chunk };
            }
            break;
          }
          case SdkMessageType.Result:
            yield* endingOf(message, gate);
            return;
        }
      }
    } finally {
      signal.removeEventListener("abort", abort);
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

function* endingOf(result: SDKResultMessage, gate: ApprovalGate): Iterable<AgentEvent> {
  if (result.subtype !== SdkResultSubtype.Success) {
    throw new Error(result.errors.join("\n") || "Claude stopped because of an error.");
  }
  if (result.is_error) {
    throw new Error(result.result);
  }
  for (const denial of result.permission_denials) {
    if (!gate.wasDeclined(denial.tool_use_id)) {
      const command = denial.tool_input.command;
      const action = typeof command === "string" ? command : denial.tool_name;
      yield { kind: AgentEventKind.ToolDenied, message: `Blocked by the Claude settings: ${action}` };
    }
  }
  yield { kind: AgentEventKind.Complete };
}
