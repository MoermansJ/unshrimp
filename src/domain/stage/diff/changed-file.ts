import type { DiffHunk } from "./diff-hunk.ts";

export interface ChangedFile {
  path: string;
  isText: boolean;
  added: number;
  removed: number;
  hunks: DiffHunk[];
}
