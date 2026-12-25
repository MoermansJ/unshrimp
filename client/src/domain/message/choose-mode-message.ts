import type { ApprovalMode } from "../settings/approval-mode.ts";
import type { MessageType } from "./message-type.ts";

export interface ChooseModeMessage {
  type: MessageType.ChooseMode;
  mode: ApprovalMode;
}
