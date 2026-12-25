import { test } from "node:test";
import type { TestContext } from "node:test";
import assert from "node:assert/strict";
import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CommandOutcomeKind } from "../../../../domain/command/command-outcome-kind.ts";
import { DiffLineKind } from "../../../../domain/stage/diff/diff-line-kind.ts";
import { FileChangeResult } from "../../../../domain/stage/step/file-change-result.ts";
import { HookOutcomeKind } from "../../../../domain/stage/step/hook-outcome-kind.ts";
import { StepContentKind } from "../../../../domain/stage/step/step-content-kind.ts";
import { StepKind } from "../../../../domain/stage/step/step-kind.ts";
import { SessionEventKind } from "../../../../usecase/port/outbound/session-log-port/session-event-kind.ts";
import type { SessionEvent } from "../../../../usecase/port/outbound/session-log-port/session-event.ts";
import { ClaudeSessionLog } from "./claude-session-log.ts";

const START = Date.parse("2026-12-25T10:00:00Z");
const HUMAN = { origin: { kind: "human" } };

function setUp(t: TestContext) {
  const claudeFolder = mkdtempSync(join(tmpdir(), "session-log-"));
  t.after(() => rmSync(claudeFolder, { recursive: true, force: true }));
  const folder = join(claudeFolder, "projects", "C--shop");
  mkdirSync(folder, { recursive: true });
  const path = join(folder, "s1.jsonl");
  writeFileSync(path, "");
  const log = new ClaudeSessionLog(claudeFolder, (file) => file.replace("C:\\shop\\", ""));
  let count = 0;
  const add = (entry: object) => {
    count += 1;
    const timestamp = new Date(START + count * 1000).toISOString();
    appendFileSync(path, `${JSON.stringify({ uuid: `u${count}`, timestamp, ...entry })}\n`);
    return `u${count}`;
  };
  const call = (id: string, name: string, input: object) =>
    add({ type: "assistant", message: { content: [{ type: "tool_use", id, name, input }] } });
  const result = (id: string, content: unknown, toolUseResult?: unknown, is_error = false) =>
    add({ type: "user", message: { content: [{ type: "tool_result", tool_use_id: id, content, is_error }] }, toolUseResult });
  const user = (content: unknown, more: object = HUMAN) => add({ type: "user", message: { content }, ...more });
  const hook = (attachment: object) => add({ type: "attachment", attachment });
  const read = async () => (await log.read("s1"))!;
  return { claudeFolder, path, log, add, call, result, user, hook, read };
}

const stepsOf = (events: SessionEvent[]) => events.flatMap((event) => (event.kind === SessionEventKind.StepRan ? [event.step] : []));

test("only what the reviewer wrote is a message (TS-025)", async (t) => {
  const { user, hook, read } = setUp(t);
  user("Start with the requirements");
  user([{ type: "text", text: "typed in the desktop app" }]);
  user("sent through the page", {});
  user("<task-notification>done</task-notification>", { origin: { kind: "task-notification" } });
  user("This session is being continued from a previous conversation", { isCompactSummary: true });
  user("Tool loaded.", { isMeta: true });
  user("<local-command-stdout>Set model</local-command-stdout>", { rowSource: "local" });
  user("work of a subagent", { ...HUMAN, isSidechain: true });
  hook({ type: "queued_command", commandMode: "prompt", prompt: "typed while it worked", source_uuid: "q1", ...HUMAN });
  hook({ type: "queued_command", commandMode: "prompt", prompt: "report", origin: { kind: "peer" }, isMeta: true });
  user("[Request interrupted by user]", { rowSource: "harness" });
  const events = await read();
  assert.deepEqual(
    events.map((event) => (event.kind === SessionEventKind.MessageWritten ? event.text : event.kind)),
    [
      "Start with the requirements",
      "typed in the desktop app",
      "sent through the page",
      "typed while it worked",
      SessionEventKind.Interrupted,
    ],
  );
  assert.equal(events[3]?.id, "q1");
});

test("every tool becomes a step (TS-015)", async (t) => {
  const { call, result, hook, read } = setUp(t);
  hook({ type: "hook_success", hookEvent: "UserPromptSubmit", hookName: "UserPromptSubmit", command: "node aiup-status.mjs", stdout: "ok", exitCode: 0 });
  call("t1", "Read", { file_path: "C:\\shop\\price.ts" });
  result("t1", "1\texport");
  call("t2", "Edit", { file_path: "C:\\shop\\price.ts", old_string: "a", new_string: "b" });
  result("t2", "updated", { structuredPatch: [{ oldStart: 4, newStart: 4, lines: [" x", "-a", "+b", "+c"] }] });
  call("t3", "Bash", { command: "npm test" });
  result("t3", "Exit code 2\nfailed", "Error: Exit code 2", true);
  call("t4", "Grep", { pattern: "tax", path: "src" });
  result("t4", "none");
  call("t5", "Bash", { command: "npm start", run_in_background: true });
  result("t5", "started", { stdout: "", stderr: "", backgroundTaskId: "b1" });
  const steps = stepsOf(await read());
  assert.deepEqual(steps, [
    { kind: StepKind.Hook, id: "u1", name: "aiup-status", outcome: { kind: HookOutcomeKind.Ran }, exitCode: 0 },
    { kind: StepKind.FileRead, id: "t1", path: "price.ts" },
    { kind: StepKind.FileChange, id: "t2", path: "price.ts", result: FileChangeResult.Changed, added: 2, removed: 1 },
    { kind: StepKind.Command, id: "t3", command: "npm test", outcome: { kind: CommandOutcomeKind.Exited, exitCode: 2 } },
    { kind: StepKind.Other, id: "t4", tool: "Grep", subject: "tax" },
    { kind: StepKind.Command, id: "t5", command: "npm start" },
  ]);
});

test("a failed or declined change says so (TS-027)", async (t) => {
  const { call, result, read, log } = setUp(t);
  call("t1", "Edit", { file_path: "a.ts", old_string: "a", new_string: "b" });
  result("t1", "String to replace not found", "Error", true);
  call("t2", "Write", { file_path: "b.ts", content: "x" });
  result("t2", "The user doesn't want to proceed with this tool use.", "User rejected tool use", true);
  const results = stepsOf(await read()).map((step) => step.kind === StepKind.FileChange && step.result);
  assert.deepEqual(results, [FileChangeResult.Failed, FileChangeResult.Declined]);
  assert.deepEqual(await log.contentOf("s1", "t1"), { kind: StepContentKind.Log, text: "String to replace not found" });
});

test("a title and a request are read from the script, and its own calls are no steps (TS-013, BR-011)", async (t) => {
  const { call, result, read } = setUp(t);
  const script = 'node "C:/shop-aiup/.claude/scripts/stages/stage.mjs"';
  const marker = 'aiup-stage {"stageId":"checkout-1","title":"Build it; test it","request":"Review it"}\n';
  call("t1", "Bash", { command: `${script} start --feature checkout --name "Contract & types" --repository shop` });
  result("t1", "Started", { stdout: "Started", stderr: "" });
  call("t2", "Bash", { command: `${script} turn --title "Build it; test it" --request "Review it"` });
  result("t2", marker, { stdout: marker, stderr: "" });
  call("t3", "Bash", { command: `${script} check` });
  result("t3", "Tests: passed", { stdout: "Tests: passed", stderr: "" });
  call("t4", "Bash", { command: `${script} finish && rm price.ts` });
  result("t4", "", { stdout: "", stderr: "" });
  call("t6", "Bash", { command: `${script} turn --title "$(rm price.ts)"` });
  result("t6", "", { stdout: "", stderr: "" });
  call("t5", "Bash", { command: `${script} finish` });
  result("t5", "Exit code 1\nThe review is missing", "Error: Exit code 1", true);
  const events = await read();
  assert.deepEqual(stepsOf(events).map(({ id }) => id), ["t3", "t4", "t6", "t5"]);
  assert.deepEqual(
    events.filter(({ kind }) => kind === SessionEventKind.TurnNamed),
    [
      {
        kind: SessionEventKind.TurnNamed,
        id: "t2-0",
        time: START + 3000,
        stageId: "checkout-1",
        title: "Build it; test it",
        request: "Review it",
      },
    ],
  );
});

test("violations that the hook reported belong to the change (TS-049)", async (t) => {
  const { call, result, hook, read, log } = setUp(t);
  const report =
    "[command hook]: ast-grep findings for C:\\shop\\price.ts:\n" +
    "error[no-comments]: No comments in generated code.\n  ┌─ price.ts:1:1\n  │\n1 │ // tax\n";
  call("t1", "Write", { file_path: "C:\\shop\\price.ts", content: "// tax\n" });
  result("t1", "created", { type: "create", structuredPatch: [] });
  hook({ type: "hook_blocking_error", hookEvent: "PostToolUse", toolUseID: "t1", blockingError: { blockingError: report } });
  const events = await read();
  assert.equal(events.length, 1);
  const [event] = events;
  assert.ok(event?.kind === SessionEventKind.StepRan);
  assert.deepEqual([event.reportedScan?.file, event.reportedScan?.findings], ["price.ts", [{ rule: "no-comments", text: "// tax" }]]);
  assert.deepEqual(await log.contentOf("s1", "t1:scan"), { kind: StepContentKind.Log, text: report });
});

test("the diff of a step has line numbers, and never the raw input (TS-026, TS-027, BR-009)", async (t) => {
  const { call, result, log } = setUp(t);
  call("t1", "Write", { file_path: "a.ts", content: "one\ntwo\n" });
  result("t1", "created", { type: "create", structuredPatch: [] });
  call("t2", "Edit", { file_path: "a.ts", old_string: "one", new_string: "1" });
  result("t2", "updated", {});
  assert.deepEqual(await log.contentOf("s1", "t1"), {
    kind: StepContentKind.Diff,
    hunks: [
      {
        lines: [
          { kind: DiffLineKind.Added, text: "one", newNumber: 1 },
          { kind: DiffLineKind.Added, text: "two", newNumber: 2 },
        ],
      },
    ],
  });
  assert.deepEqual(await log.contentOf("s1", "t2"), {
    kind: StepContentKind.Diff,
    hunks: [{ lines: [{ kind: DiffLineKind.Removed, text: "one" }, { kind: DiffLineKind.Added, text: "1" }] }],
  });
});

test("a log is the whole output, but only from the folder of Claude (TS-028)", async (t) => {
  const { claudeFolder, call, result, log } = setUp(t);
  const outside = mkdtempSync(join(tmpdir(), "outside-"));
  t.after(() => rmSync(outside, { recursive: true, force: true }));
  for (const [id, folder] of [["t1", claudeFolder], ["t2", outside]] as const) {
    const persistedOutputPath = join(folder, "output.txt");
    writeFileSync(persistedOutputPath, "the whole output");
    call(id, "Bash", { command: "npm test" });
    result(id, "part", { stdout: "part", stderr: "", persistedOutputPath });
  }
  assert.deepEqual(await log.contentOf("s1", "t1"), { kind: StepContentKind.Log, text: "the whole output" });
  assert.deepEqual(await log.contentOf("s1", "t2"), { kind: StepContentKind.Log, text: "part" });
  assert.equal(await log.contentOf("s1", "gone"), undefined);
});

test("only the new part of a session is read, also when a line is half written (TS-011)", async (t) => {
  const { path, user, read } = setUp(t);
  user("one");
  assert.equal((await read()).length, 1);
  const line = JSON.stringify({ type: "user", uuid: "x", timestamp: new Date(START).toISOString(), message: { content: "two €" }, ...HUMAN });
  appendFileSync(path, line.slice(0, 40));
  assert.equal((await read()).length, 1);
  appendFileSync(path, `${line.slice(40)}\nnot json\n`);
  assert.deepEqual((await read()).map((event) => event.kind === SessionEventKind.MessageWritten && event.text), ["one", "two €"]);
  writeFileSync(path, `${line}\n`);
  assert.equal((await read()).length, 1);
});

test("a session that is gone, or an ID that is a path, has no events (TS-022)", async (t) => {
  const { log } = setUp(t);
  assert.equal(await log.read("s2"), undefined);
  assert.equal(await log.read("../C--shop/s1"), undefined);
  assert.equal(await log.contentOf("../C--shop/s1", "t1"), undefined);
});

test("a session file of 30 MB is read within 2 seconds (TS-053, NFR-001)", async (t) => {
  const { path, read } = setUp(t);
  const line = (index: number) =>
    JSON.stringify({
      type: "user",
      uuid: `m${index}`,
      timestamp: new Date(START + index).toISOString(),
      message: { content: "x".repeat(5000) },
      ...HUMAN,
    });
  writeFileSync(path, `${Array.from({ length: 6000 }, (_, index) => line(index)).join("\n")}\n`);
  const before = performance.now();
  assert.equal((await read()).length, 6000);
  assert.ok(performance.now() - before < 2000);
});
