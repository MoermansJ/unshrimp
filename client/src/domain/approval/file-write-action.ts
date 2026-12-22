import type { ApprovalActionKind } from "./approval-action-kind.ts";

export interface FileWriteAction {
  kind: ApprovalActionKind.FileWrite;
  path: string;
  content: string;
  replacesExisting: boolean;
}
