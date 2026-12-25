import type { MessageType } from "./message-type.ts";

export interface TakeBackMessage {
  type: MessageType.TakeBack;
  exchangeId: string;
}
