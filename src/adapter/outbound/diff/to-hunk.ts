import type { DiffHunk } from "../../../domain/stage/diff/diff-hunk.ts";
import { DiffLineKind } from "../../../domain/stage/diff/diff-line-kind.ts";
import type { DiffLine } from "../../../domain/stage/diff/diff-line.ts";

export function toHunk(oldStart: number, newStart: number, patchLines: string[]): DiffHunk {
  let oldNumber = oldStart;
  let newNumber = newStart;
  const lines = patchLines.flatMap((line): DiffLine[] => {
    const text = line.slice(1).replace(/\r$/, "");
    switch (line[0]) {
      case "+":
        return [{ kind: DiffLineKind.Added, text, newNumber: newNumber++ }];
      case "-":
        return [{ kind: DiffLineKind.Removed, text, oldNumber: oldNumber++ }];
      case "\\":
        return [];
      default:
        return [{ kind: DiffLineKind.Unchanged, text, oldNumber: oldNumber++, newNumber: newNumber++ }];
    }
  });
  return { lines };
}

export function countLines(hunks: DiffHunk[], kind: DiffLineKind): number {
  return hunks.reduce((sum, { lines }) => sum + lines.filter((line) => line.kind === kind).length, 0);
}
