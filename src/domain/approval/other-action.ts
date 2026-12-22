import type { ApprovalActionKind } from "./approval-action-kind.ts";

export interface OtherAction {
  kind: ApprovalActionKind.Other;
  tool: string;
  input: string;
}
