import type { MessageType } from "./message-type.ts";

export interface ReplyStoppedMessage {
  type: MessageType.ReplyStopped;
  exchangeId: string;
}
