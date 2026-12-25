import type { MessageType } from "./message-type.ts";

export interface SessionUnreadableMessage {
  type: MessageType.SessionUnreadable;
  message: string;
}
