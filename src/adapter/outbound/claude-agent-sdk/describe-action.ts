import { existsSync } from "node:fs";
import { ApprovalActionKind } from "../../../domain/approval/approval-action-kind.ts";
import type { ApprovalAction } from "../../../domain/approval/approval-action.ts";
import { SdkToolName } from "./sdk-message/sdk-tool-name.ts";

export function describeAction(tool: string, input: Record<string, unknown>): ApprovalAction {
  const { command, description, file_path: path, old_string: before, new_string: after, content } = input;

  if ((tool === SdkToolName.Bash || tool === SdkToolName.PowerShell) && typeof command === "string") {
    return {
      kind: ApprovalActionKind.Command,
      command,
      ...(typeof description === "string" ? { description } : {}),
    };
  }
  if (tool === SdkToolName.Edit && typeof path === "string" && typeof before === "string" && typeof after === "string") {
    return { kind: ApprovalActionKind.FileEdit, path, before, after, everyOccurrence: input.replace_all === true };
  }
  if (tool === SdkToolName.Write && typeof path === "string" && typeof content === "string") {
    return { kind: ApprovalActionKind.FileWrite, path, content, replacesExisting: existsSync(path) };
  }
  return { kind: ApprovalActionKind.Other, tool, input: JSON.stringify(input, null, 2) };
}
