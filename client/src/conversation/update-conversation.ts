import { MessageType } from "../domain/message/message-type.ts";
import type { ServerMessage } from "../domain/message/server-message.ts";
import { applyServerMessage } from "./apply-server-message.ts";
import type { Conversation } from "./conversation.ts";

export function updateConversation(conversation: Conversation, message: ServerMessage, now: number): Conversation {
  const { exchanges, draft } = conversation;
  if (message.type !== MessageType.InputTakenBack) {
    return { ...conversation, exchanges: applyServerMessage(exchanges, message, now) };
  }
  const takenBack = exchanges.find(({ id }) => id === message.exchangeId);
  return {
    exchanges: exchanges.filter((exchange) => exchange !== takenBack),
    draft: [draft, takenBack?.prompt].filter(Boolean).join("\n"),
  };
}
