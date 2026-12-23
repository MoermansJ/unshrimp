import type { ApprovalAction } from "../domain/approval/approval-action.ts";
import type { ApprovalStatus } from "./approval-status.ts";
import type { ExchangePartKind } from "./exchange-part-kind.ts";

export interface ApprovalPart {
  kind: ExchangePartKind.Approval;
  requestId: string;
  action: ApprovalAction;
  status: ApprovalStatus;
}
