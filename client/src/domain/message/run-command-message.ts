import type { MessageType } from "./message-type.ts";

export interface RunCommandMessage {
  type: MessageType.RunCommand;
  exchangeId: string;
  command: string;
}
