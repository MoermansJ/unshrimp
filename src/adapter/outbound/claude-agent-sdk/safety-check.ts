import { ApprovalActionKind } from "../../../domain/approval/approval-action-kind.ts";
import type { ApprovalAction } from "../../../domain/approval/approval-action.ts";

const BLOCKED = "denied by the Claude Code auto mode classifier";
const REASON = /auto mode classifier\. Reason: ([\s\S]+?)(?:\. If you have other tasks|$)/;
const NO_REASON = "[No rule named]";

export function isBlockedBySafetyCheck(result: string): boolean {
  return result.includes(BLOCKED);
}

export function describeBlock(action: ApprovalAction, result: string): string {
  const reason = REASON.exec(result)?.[1];
  const block = `Blocked by the safety check: ${nameOf(action)}`;
  return reason === undefined || reason.startsWith(NO_REASON) ? block : `${block}\nReason: ${reason}`;
}

function nameOf(action: ApprovalAction): string {
  switch (action.kind) {
    case ApprovalActionKind.Command:
      return action.command;
    case ApprovalActionKind.FileEdit:
    case ApprovalActionKind.FileWrite:
      return action.path;
    case ApprovalActionKind.Other:
      return action.tool;
  }
}
