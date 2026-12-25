import type { ApprovalAction } from "../domain/approval/approval-action.ts";
import type { ExchangePartKind } from "./exchange-part-kind.ts";

export interface FileChangePart {
  kind: ExchangePartKind.FileChange;
  action: ApprovalAction;
}
