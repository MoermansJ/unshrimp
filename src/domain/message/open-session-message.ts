import type { MessageType } from "./message-type.ts";

export interface OpenSessionMessage {
  type: MessageType.OpenSession;
  sessionId?: string;
}
