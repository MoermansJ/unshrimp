import type { MessageType } from "./message-type.ts";

export interface LeaveSessionMessage {
  type: MessageType.LeaveSession;
}
