import type { ApprovalActionKind } from "./approval-action-kind.ts";

export interface CommandAction {
  kind: ApprovalActionKind.Command;
  command: string;
  description?: string;
}
