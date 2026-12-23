import { test } from "node:test";
import assert from "node:assert/strict";
import { findEndReport } from "./shell-script.ts";

const report = "\u001eTOKENabc\u001e";

test("separates the output from the report that ends a command", () => {
  assert.deepEqual(findEndReport(`no newline${report}`, "TOKEN"), { before: "no newline", report: "abc", held: "" });
});

test("holds back a report that arrives in pieces", () => {
  for (let length = 1; length < report.length; length += 1) {
    const piece = report.slice(0, length);
    assert.deepEqual(findEndReport(`text${piece}`, "TOKEN"), { before: "text", held: piece }, piece);
  }
});

test("output that only looks like a report is just output", () => {
  assert.deepEqual(findEndReport(`a\u001eb${report}`, "TOKEN"), { before: "a\u001eb", report: "abc", held: "" });
  assert.deepEqual(findEndReport("a\u001eb\u001eTO", "TOKEN"), { before: "a\u001eb", held: "\u001eTO" });
});
