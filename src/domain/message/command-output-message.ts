import type { MessageType } from "./message-type.ts";

export interface CommandOutputMessage {
  type: MessageType.CommandOutput;
  exchangeId: string;
  commandId: string;
  text: string;
}
