import type { ApprovalActionKind } from "./approval-action-kind.ts";

export interface FileEditAction {
  kind: ApprovalActionKind.FileEdit;
  path: string;
  before: string;
  after: string;
  everyOccurrence: boolean;
}
