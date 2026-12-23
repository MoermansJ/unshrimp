import type { MessageType } from "./message-type.ts";

export interface InputStartedMessage {
  type: MessageType.InputStarted;
  exchangeId: string;
}
