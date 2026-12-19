import { MessageType } from "../../domain/message/message-type.ts";
import type { ServerMessage } from "../../domain/message/server-message.ts";
import type { ConversationPort } from "../port/inbound/conversation-port/conversation-port.ts";
import type { AgentPort } from "../port/outbound/agent-port/agent-port.ts";
import { AgentEventKind } from "../port/outbound/agent-event/agent-event-kind.ts";

export class ConversationService implements ConversationPort {
  constructor(private readonly agent: AgentPort) {}

  async *handlePrompt(
    exchangeId: string,
    text: string,
  ): AsyncIterable<ServerMessage> {
    for await (const event of this.agent.sendPrompt(text)) {
      switch (event.kind) {
        case AgentEventKind.Chunk:
          yield { type: MessageType.ReplyChunk, exchangeId, text: event.text };
          break;
        case AgentEventKind.Complete:
          yield { type: MessageType.ReplyComplete, exchangeId };
          return;
        case AgentEventKind.ToolDenied:
          yield {
            type: MessageType.ToolDenied,
            exchangeId,
            message: event.message,
          };
          return;
      }
    }
  }
}
