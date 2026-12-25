import type { DiffHunk } from "../diff/diff-hunk.ts";
import type { StepContentKind } from "./step-content-kind.ts";

export interface DiffContent {
  kind: StepContentKind.Diff;
  hunks: DiffHunk[];
}
