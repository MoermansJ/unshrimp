import type { MessageType } from "./message-type.ts";

export interface ApprovalResolvedMessage {
  type: MessageType.ApprovalResolved;
  exchangeId: string;
  requestId: string;
  approved: boolean;
}
