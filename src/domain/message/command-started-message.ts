import type { MessageType } from "./message-type.ts";

export interface CommandStartedMessage {
  type: MessageType.CommandStarted;
  exchangeId: string;
  commandId: string;
  command: string;
}
