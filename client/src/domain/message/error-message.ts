import { MessageType } from "./message-type.ts";

export interface ErrorMessage {
  type: MessageType.Error;
  exchangeId: string;
  message: string;
}
