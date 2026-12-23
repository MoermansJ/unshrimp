import { test } from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { changesFile, changesOrdinaryProjectFile } from "./file-changes.ts";

const project = resolve("/demo");

test("only ordinary files in the project can change without a card (FR-006, C-003)", () => {
  const isOrdinary = (path: unknown) => changesOrdinaryProjectFile("Write", { file_path: path }, project);
  for (const path of [resolve("/demo/notes.txt"), "client/app.ts", resolve("/demo/.gitignore"), "a/../b.txt"]) {
    assert.equal(isOrdinary(path), true, path);
  }
  for (const path of [
    resolve("/other/notes.txt"),
    resolve("/demo-two/notes.txt"),
    "../notes.txt",
    "client/../../notes.txt",
    ".git/hooks/pre-commit",
    ".CLAUDE/settings.json",
    ".claude./settings.json",
    "",
    undefined,
  ]) {
    assert.equal(isOrdinary(path), false, String(path));
  }
  assert.equal(changesOrdinaryProjectFile("NotebookEdit", { notebook_path: "a.ipynb" }, project), true);
  assert.equal(changesOrdinaryProjectFile("Bash", { command: "rm notes.txt" }, project), false);
});

test("knows which tools change files", () => {
  assert.deepEqual(["Edit", "Write", "NotebookEdit", "Bash", "Read"].map(changesFile), [true, true, true, false, false]);
});
