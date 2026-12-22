import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { describeAction } from "./describe-action.ts";
import { ApprovalActionKind } from "../../../domain/approval/approval-action-kind.ts";

const existing = fileURLToPath(import.meta.url);

test("describes a command exactly as it will run", () => {
  assert.deepEqual(describeAction("Bash", { command: "echo hi > hi.txt", description: "Writes hi", timeout: 5 }), {
    kind: ApprovalActionKind.Command,
    command: "echo hi > hi.txt",
    description: "Writes hi",
  });
  assert.deepEqual(describeAction("PowerShell", { command: "Get-Date" }), {
    kind: ApprovalActionKind.Command,
    command: "Get-Date",
  });
});

test("describes what a file edit replaces (TS-024)", () => {
  const input = { file_path: "notes.txt", old_string: "red", new_string: "blue" };
  const expected = { kind: ApprovalActionKind.FileEdit, path: "notes.txt", before: "red", after: "blue" };
  assert.deepEqual(describeAction("Edit", input), { ...expected, everyOccurrence: false });
  assert.deepEqual(describeAction("Edit", { ...input, replace_all: true }), { ...expected, everyOccurrence: true });
});

test("says whether writing a file replaces an existing one", () => {
  for (const [path, replacesExisting] of [[existing, true], [`${existing}.new`, false]] as const) {
    assert.deepEqual(describeAction("Write", { file_path: path, content: "hi" }), {
      kind: ApprovalActionKind.FileWrite,
      path,
      content: "hi",
      replacesExisting,
    });
  }
});

test("shows the full input of any other tool, or of a known tool with unexpected input", () => {
  for (const [tool, input] of [["WebFetch", { url: "https://example.com" }], ["Bash", { cmd: "rm" }], ["Edit", { file_path: "a" }]] as const) {
    assert.deepEqual(describeAction(tool, input), {
      kind: ApprovalActionKind.Other,
      tool,
      input: JSON.stringify(input, null, 2),
    });
  }
});
