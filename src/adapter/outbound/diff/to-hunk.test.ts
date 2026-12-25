import { test } from "node:test";
import assert from "node:assert/strict";
import { DiffLineKind } from "../../../domain/stage/diff/diff-line-kind.ts";
import { countLines, toHunk } from "./to-hunk.ts";

test("lines get the numbers of the old and the new file (TS-026)", () => {
  const hunk = toHunk(4, 6, [" a", "-b", "+c", "+d", " e\r", "\\ No newline at end of file"]);
  assert.deepEqual(hunk.lines, [
    { kind: DiffLineKind.Unchanged, text: "a", oldNumber: 4, newNumber: 6 },
    { kind: DiffLineKind.Removed, text: "b", oldNumber: 5 },
    { kind: DiffLineKind.Added, text: "c", newNumber: 7 },
    { kind: DiffLineKind.Added, text: "d", newNumber: 8 },
    { kind: DiffLineKind.Unchanged, text: "e", oldNumber: 6, newNumber: 9 },
  ]);
  assert.deepEqual([countLines([hunk], DiffLineKind.Added), countLines([hunk], DiffLineKind.Removed)], [2, 1]);
});
