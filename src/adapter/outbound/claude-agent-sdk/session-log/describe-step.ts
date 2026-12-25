import type { Step } from "../../../../domain/stage/step/step.ts";
import { FileChangeResult } from "../../../../domain/stage/step/file-change-result.ts";
import { StepKind } from "../../../../domain/stage/step/step-kind.ts";
import { changesFile } from "../file-changes.ts";
import { SdkToolName } from "../sdk-message/sdk-tool-name.ts";

const SUBJECT_FIELDS = ["pattern", "query", "url", "skill", "description", "file_path", "path", "subject"];
const LONGEST_SUBJECT = 200;

export function describeStep(
  id: string,
  tool: string,
  input: Record<string, unknown>,
  shorten: (path: string) => string,
): Step {
  const path = input.file_path ?? input.notebook_path;
  if ((tool === SdkToolName.Bash || tool === SdkToolName.PowerShell) && typeof input.command === "string") {
    return { kind: StepKind.Command, id, command: input.command };
  }
  if (tool === SdkToolName.Read && typeof path === "string") {
    return { kind: StepKind.FileRead, id, path: shorten(path) };
  }
  if (changesFile(tool) && typeof path === "string") {
    return { kind: StepKind.FileChange, id, path: shorten(path), result: FileChangeResult.Changed, added: 0, removed: 0 };
  }
  const subject = [...SUBJECT_FIELDS.map((field) => input[field]), ...Object.values(input)].find(
    (value) => typeof value === "string" && value !== "",
  );
  return { kind: StepKind.Other, id, tool, subject: String(subject ?? "").slice(0, LONGEST_SUBJECT) };
}
