import { test } from "node:test";
import assert from "node:assert/strict";
import { describeCommand } from "./describe-command.ts";
import { CommandOutcomeKind } from "../../../../domain/command/command-outcome-kind.ts";

const exited = (exitCode: number) => ({ kind: CommandOutcomeKind.Exited, exitCode }) as const;
const neverSave = () => assert.fail("must not save the output");

test("describes a command as the CLI does", () => {
  assert.deepEqual(describeCommand({ command: "npm test", output: "\u001b[32mok\u001b[0m\r\n", outcome: exited(0) }, neverSave), [
    "<bash-input>npm test</bash-input>",
    "<bash-stdout>ok</bash-stdout><bash-stderr></bash-stderr>",
  ]);
  const [, failed] = describeCommand({ command: "npm test", output: "no", outcome: exited(3) }, neverSave);
  assert.equal(failed, "<bash-stdout>no</bash-stdout><bash-stderr>Exit code 3</bash-stderr>");
  const [, stopped] = describeCommand({ command: "ping", output: "", outcome: { kind: CommandOutcomeKind.Stopped } }, neverSave);
  assert.match(stopped!, /stopped/);
  const [, running] = describeCommand({ command: "npm run dev", output: "ready" }, neverSave);
  assert.match(running!, /still running/);
});

test("long output stays within the limits of the CLI (BR-022, TS-031)", () => {
  const saved: string[] = [];
  const describe = (length: number, exitCode: number) =>
    describeCommand({ command: "c", output: "x".repeat(length), outcome: exited(exitCode) }, (output) => {
      saved.push(output);
      return "C:\\outputs\\1.txt";
    })[1]!;
  const letters = (text: string) => text.match(/x+/g)!.map(({ length }) => length);

  assert.deepEqual(letters(describe(20_000, 0)), [20_000]);
  assert.equal(saved.length, 0);
  const preview = describe(100_000, 0);
  assert.match(preview, /C:\\outputs\\1\.txt/);
  assert.equal(Math.max(...letters(preview)), 2_000);
  assert.equal(saved[0]!.length, 100_000);
  assert.deepEqual(letters(describe(100_000, 1)).filter((length) => length > 1), [5_000, 5_000]);
  assert.equal(saved.length, 1);
});
