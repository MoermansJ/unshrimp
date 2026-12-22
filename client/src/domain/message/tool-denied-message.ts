import { MessageType } from "./message-type.ts";

export interface ToolDeniedMessage {
  type: MessageType.ToolDenied;
  exchangeId: string;
  message: string;
}
