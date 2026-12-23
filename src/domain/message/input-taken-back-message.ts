import type { MessageType } from "./message-type.ts";

export interface InputTakenBackMessage {
  type: MessageType.InputTakenBack;
  exchangeId: string;
}
