import type { MessageType } from "./message-type.ts";

export interface MoveToBackgroundMessage {
  type: MessageType.MoveToBackground;
  exchangeId: string;
}
