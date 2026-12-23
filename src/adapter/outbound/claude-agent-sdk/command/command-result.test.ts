import { test } from "node:test";
import assert from "node:assert/strict";
import { readCommandResult } from "./command-result.ts";
import { CommandOutcomeKind } from "../../../../domain/command/command-outcome-kind.ts";

const exited = (exitCode: number) => ({ kind: CommandOutcomeKind.Exited, exitCode });

test("reads the output of a command that succeeded", () => {
  const output = { stdout: "2 passed", stderr: "a warning", interrupted: false };
  assert.deepEqual(readCommandResult(output, "ignored", false), { text: "2 passed\na warning", outcome: exited(0) });
});

test("reads the exit code of a command that failed", () => {
  const content = "Exit code 3\ntick 1\ntick 2";
  assert.deepEqual(readCommandResult("Error: " + content, content, true), { text: "tick 1\ntick 2", outcome: exited(3) });
});

test("a search without matches did not succeed", () => {
  const output = { stdout: "", stderr: "", returnCodeInterpretation: "No matches found" };
  assert.deepEqual(readCommandResult(output, "", false).outcome, exited(1));
});

test("a command that was interrupted counts as stopped (TS-035)", () => {
  const stopped = { kind: CommandOutcomeKind.Stopped };
  assert.deepEqual(readCommandResult("User rejected tool use", "The user doesn't want to proceed", true).outcome, stopped);
  assert.deepEqual(readCommandResult({ stdout: "half", interrupted: true }, "", false), { text: "half", outcome: stopped });
});
