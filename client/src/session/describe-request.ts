import { ApprovalActionKind } from "../domain/approval/approval-action-kind.ts";
import type { ApprovalAction } from "../domain/approval/approval-action.ts";

export function describeRequest(action: ApprovalAction): string {
  switch (action.kind) {
    case ApprovalActionKind.Command:
      return `Run ${action.command}?`;
    case ApprovalActionKind.FileEdit:
      return `Change ${fileName(action.path)}?`;
    case ApprovalActionKind.FileWrite:
      return `${action.replacesExisting ? "Replace" : "Create"} ${fileName(action.path)}?`;
    case ApprovalActionKind.Other:
      return `Use ${action.tool}?`;
  }
}

function fileName(path: string): string {
  return path.split(/[\\/]/).at(-1) || path;
}
