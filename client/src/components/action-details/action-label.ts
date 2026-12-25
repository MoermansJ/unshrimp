import { ApprovalActionKind } from "../../domain/approval/approval-action-kind.ts";
import type { ApprovalAction } from "../../domain/approval/approval-action.ts";

export function actionLabel(action: ApprovalAction): string {
  switch (action.kind) {
    case ApprovalActionKind.Command:
      return "Command";
    case ApprovalActionKind.FileEdit:
      return "File change";
    case ApprovalActionKind.FileWrite:
      return action.replacesExisting ? "Replace file" : "New file";
    case ApprovalActionKind.Other:
      return action.tool;
  }
}
