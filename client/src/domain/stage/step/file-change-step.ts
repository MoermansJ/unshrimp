import type { FileChangeResult } from "./file-change-result.ts";
import type { StepKind } from "./step-kind.ts";

export interface FileChangeStep {
  kind: StepKind.FileChange;
  id: string;
  path: string;
  result: FileChangeResult;
  added: number;
  removed: number;
}
