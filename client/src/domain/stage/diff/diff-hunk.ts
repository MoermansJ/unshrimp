import type { DiffLine } from "./diff-line.ts";

export interface DiffHunk {
  lines: DiffLine[];
}
