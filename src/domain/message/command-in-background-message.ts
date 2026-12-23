import type { MessageType } from "./message-type.ts";

export interface CommandInBackgroundMessage {
  type: MessageType.CommandInBackground;
  exchangeId: string;
}
