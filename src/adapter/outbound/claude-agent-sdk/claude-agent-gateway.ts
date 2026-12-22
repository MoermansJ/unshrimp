import { query as runAgentQuery } from "@anthropic-ai/claude-agent-sdk";
import type { Options, SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import type { AgentPort } from "../../../usecase/port/outbound/agent-port/agent-port.ts";
import type { AgentEvent } from "../../../usecase/port/outbound/agent-event/agent-event.ts";
import { AgentEventKind } from "../../../usecase/port/outbound/agent-event/agent-event-kind.ts";
import { SdkMessageType } from "./sdk-message/sdk-message-type.ts";
import { SdkSystemMessageSubtype } from "./sdk-message/sdk-system-message-subtype.ts";
import { SdkStreamEventType } from "./sdk-message/sdk-stream-event-type.ts";
import { SdkContentBlockDeltaType } from "./sdk-message/sdk-content-block-delta-type.ts";
import { SdkPermissionBehavior } from "./sdk-message/sdk-permission-behavior.ts";
import { SdkPermissionMode } from "./sdk-message/sdk-permission-mode.ts";

export const TOOL_DENIED_MESSAGE = "Tool use is not permitted in this proof of concept.";

type QueryFn = (params: { prompt: string; options?: Options }) => AsyncIterable<SDKMessage>;

export class ClaudeAgentGateway implements AgentPort {
  constructor(private readonly runQuery: QueryFn = runAgentQuery) {}

  async *sendPrompt(text: string): AsyncIterable<AgentEvent> {
    for await (const message of this.runQuery({
      prompt: text,
      options: {
        includePartialMessages: true,
        permissionMode: SdkPermissionMode.Default,
        canUseTool: async () => ({
          behavior: SdkPermissionBehavior.Deny,
          message: TOOL_DENIED_MESSAGE,
          interrupt: true,
        }),
      },
    })) {
      if (message.type === SdkMessageType.System && message.subtype === SdkSystemMessageSubtype.PermissionDenied) {
        yield { kind: AgentEventKind.ToolDenied, message: message.message };
        return;
      }

      if (
        message.type === SdkMessageType.StreamEvent &&
        message.event.type === SdkStreamEventType.ContentBlockDelta &&
        message.event.delta.type === SdkContentBlockDeltaType.TextDelta
      ) {
        yield { kind: AgentEventKind.Chunk, text: message.event.delta.text };
        continue;
      }

      if (message.type === SdkMessageType.Result) {
        if (message.permission_denials.length > 0) {
          yield { kind: AgentEventKind.ToolDenied, message: TOOL_DENIED_MESSAGE };
        } else {
          yield { kind: AgentEventKind.Complete };
        }
        return;
      }
    }
  }
}
