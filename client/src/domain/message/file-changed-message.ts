import type { ApprovalAction } from "../approval/approval-action.ts";
import type { MessageType } from "./message-type.ts";

export interface FileChangedMessage {
  type: MessageType.FileChanged;
  exchangeId: string;
  action: ApprovalAction;
}
