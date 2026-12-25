import type { ChangedFile } from "../../../domain/stage/diff/changed-file.ts";
import type { DiffHunk } from "../../../domain/stage/diff/diff-hunk.ts";
import { DiffLineKind } from "../../../domain/stage/diff/diff-line-kind.ts";
import { countLines, toHunk } from "../diff/to-hunk.ts";

const FILE_START = /^diff --git /m;
const FILE_PATH = /^"?a\/(.*?)"? "?b\/\1"?\r?$/;
const HUNK_START = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@.*$/;

export function parsePatch(patch: string): ChangedFile[] {
  return patch.split(FILE_START).slice(1).map(parseFile);
}

function parseFile(part: string): ChangedFile {
  const lines = part.replace(/\n$/, "").split("\n");
  const starts = lines.flatMap((line, index) => (HUNK_START.test(line) ? [index] : []));
  const hunks = starts.map((start, index): DiffHunk => {
    const [, oldStart, newStart] = HUNK_START.exec(lines[start] ?? "") ?? [];
    return toHunk(Number(oldStart), Number(newStart), lines.slice(start + 1, starts[index + 1]));
  });
  return {
    path: FILE_PATH.exec(lines[0] ?? "")?.[1] ?? lines[0] ?? "",
    isText: !lines.slice(0, starts[0]).some((line) => line.startsWith("Binary files ")),
    added: countLines(hunks, DiffLineKind.Added),
    removed: countLines(hunks, DiffLineKind.Removed),
    hunks,
  };
}
