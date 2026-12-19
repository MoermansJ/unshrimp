import type { ServerMessage } from "../../../../domain/message/server-message.ts";

export interface ConversationPort {
  handlePrompt(exchangeId: string, text: string): AsyncIterable<ServerMessage>;
}
