import type { DiffHunk } from "../../../../domain/stage/diff/diff-hunk.ts";
import { DiffLineKind } from "../../../../domain/stage/diff/diff-line-kind.ts";
import { toHunk } from "../../diff/to-hunk.ts";

interface PatchHunk {
  oldStart: number;
  newStart: number;
  lines: string[];
}

export function readHunks(input: Record<string, unknown>, output: unknown): DiffHunk[] {
  const { structuredPatch } = (typeof output === "object" && output !== null ? output : {}) as {
    structuredPatch?: PatchHunk[];
  };
  if (Array.isArray(structuredPatch) && structuredPatch.length > 0) {
    return structuredPatch.map(({ oldStart, newStart, lines }) => toHunk(oldStart, newStart, lines));
  }
  if (typeof input.content === "string") {
    return [toHunk(0, 1, linesOf(input.content).map((line) => `+${line}`))];
  }
  const removed = linesOf(input.old_string).map((text) => ({ kind: DiffLineKind.Removed, text }));
  const added = linesOf(input.new_string ?? input.new_source).map((text) => ({ kind: DiffLineKind.Added, text }));
  return [{ lines: [...removed, ...added] }];
}

function linesOf(text: unknown): string[] {
  return typeof text !== "string" || text === "" ? [] : text.replace(/\r?\n$/, "").split(/\r?\n/);
}
