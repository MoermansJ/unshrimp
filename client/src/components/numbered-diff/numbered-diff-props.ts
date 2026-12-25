import type { DiffHunk } from "../../domain/stage/diff/diff-hunk.ts";

export interface NumberedDiffProps {
  hunks: DiffHunk[];
}
