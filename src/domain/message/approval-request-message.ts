import type { ApprovalAction } from "../approval/approval-action.ts";
import type { MessageType } from "./message-type.ts";

export interface ApprovalRequestMessage {
  type: MessageType.ApprovalRequest;
  exchangeId: string;
  requestId: string;
  action: ApprovalAction;
}
