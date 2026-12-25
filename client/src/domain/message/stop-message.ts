import type { MessageType } from "./message-type.ts";

export interface StopMessage {
  type: MessageType.Stop;
  exchangeId: string;
}
