import { MessageType } from "./message-type.ts";

export interface ReplyCompleteMessage {
  type: MessageType.ReplyComplete;
  exchangeId: string;
}
