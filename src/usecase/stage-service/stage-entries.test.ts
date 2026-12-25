import { test } from "node:test";
import assert from "node:assert/strict";
import type { StageRecord } from "../../domain/stage/record/stage-record.ts";
import { StageEntryKind } from "../../domain/stage/stage-entry-kind.ts";
import { FileChangeResult } from "../../domain/stage/step/file-change-result.ts";
import { HookOutcomeKind } from "../../domain/stage/step/hook-outcome-kind.ts";
import { StepKind } from "../../domain/stage/step/step-kind.ts";
import type { Turn } from "../../domain/stage/turn.ts";
import type { Scan } from "../port/outbound/scan-log-port/scan.ts";
import { SessionEventKind } from "../port/outbound/session-log-port/session-event-kind.ts";
import type { SessionEvent } from "../port/outbound/session-log-port/session-event.ts";
import { mergeLogs } from "./merge-logs.ts";
import { ScanTally } from "./scan-tally.ts";
import type { SessionLog } from "./session-log.ts";
import { stageEntries } from "./stage-entries.ts";
import { at, changeAt, commandAt, messageAt, nameAt, runAt, scanAt, stageOf } from "./stage-samples.ts";

function entriesOf(stages: StageRecord[], logs: SessionLog[], scans: Scan[] = []) {
  const tally = new ScanTally(scans, mergeLogs(logs));
  return stages.map((stage) => {
    const others = stages.filter((each) => each !== stage);
    return stageEntries(stage, others, logs.filter(({ sessionId }) => stage.sessions.includes(sessionId)), tally);
  });
}

function turnsOf(stages: StageRecord[], events: SessionEvent[], scans: Scan[] = []): Turn[][] {
  return entriesOf(stages, [{ sessionId: "s1", events }], scans).map((entries) => entries as Turn[]);
}

const idsOf = (turn: Turn | undefined) => turn?.steps.map(({ id }) => id);

test("turns have a title, their steps in order and a request (TS-013, BR-007)", () => {
  const [turns] = turnsOf(
    [stageOf("docs", 0, 100)],
    [
      messageAt(1, "please draft"),
      commandAt(2, "ls"),
      changeAt(3, "use-cases.md"),
      nameAt(4, "docs", "Draft the use cases", "Review it"),
      messageAt(10, "Approved"),
      commandAt(11, "git commit"),
      nameAt(12, "docs", "Commit the approved use cases"),
    ],
  );
  assert.deepEqual(
    turns!.map(({ title, message, request, isWaiting }) => [title, message, request, isWaiting]),
    [
      ["Draft the use cases", "please draft", "Review it", false],
      ["Commit the approved use cases", "Approved", undefined, false],
    ],
  );
  assert.deepEqual(turns!.map(idsOf), [["c2", "f3"], ["c11"]]);
});

test("a turn without a title shows the message of the reviewer (TS-017)", () => {
  const [turns] = turnsOf([stageOf("a", 0)], [messageAt(1, "fix the rounding"), commandAt(2, "ls")]);
  assert.equal(turns![0]?.title, "fix the rounding");
});

test("one message that ends a stage and starts the next appears in both (TS-018, BR-006)", () => {
  const [first, second] = turnsOf(
    [stageOf("requirements", 0, 20), stageOf("use-cases", 30)],
    [
      messageAt(1, "Start"),
      changeAt(2, "requirements.md"),
      messageAt(10, "Approved"),
      commandAt(11, "git commit"),
      nameAt(19, "requirements", "Commit the requirements"),
      changeAt(31, "use-cases.md"),
      nameAt(40, "use-cases", "Draft the use cases", "Review it"),
    ],
  );
  assert.deepEqual(first!.map(idsOf), [["f2"], ["c11"]]);
  assert.deepEqual(second!.map(idsOf), [["f31"]]);
  assert.deepEqual([first![1]?.title, second![0]?.title], ["Commit the requirements", "Draft the use cases"]);
  assert.deepEqual([first![1]?.continuesMessage, second![0]?.continuesMessage], [false, true]);
  assert.equal(second![0]?.message, "Approved");
});

test("one message can touch three stages, and no step appears twice (TS-019, BR-006)", () => {
  const stages = turnsOf(
    [stageOf("a", 0, 10), stageOf("b", 20, 30), stageOf("c", 40)],
    [messageAt(1, "Go on"), ...[2, 3, 21, 22, 23, 41, 42, 43, 44].map((second) => commandAt(second, "x"))],
  );
  assert.deepEqual(stages.map((turns) => turns.map(({ steps }) => steps.length)), [[2], [3], [4]]);
  const ids = stages.flat().flatMap((turn) => idsOf(turn) ?? []);
  assert.equal(new Set(ids).size, 9);
});

test("the first stage does not continue anything, although the message came before it", () => {
  const [turns] = turnsOf([stageOf("a", 5)], [messageAt(1, "Develop checkout"), commandAt(2, "ls"), changeAt(6, "a.md")]);
  assert.deepEqual([turns![0]?.continuesMessage, idsOf(turns![0])], [false, ["f6"]]);
});

test("a stage over two sessions shows every turn once and in order (TS-020, BR-007, BR-008)", () => {
  const first = [messageAt(1, "one"), commandAt(2, "a"), messageAt(3, "two"), commandAt(4, "b")];
  const second = [...first, messageAt(5, "three"), commandAt(6, "c")];
  const [entries] = entriesOf(
    [stageOf("a", 0, undefined, { sessions: ["s1", "s2"] })],
    [
      { sessionId: "s2", events: second },
      { sessionId: "s1", events: first },
    ],
  );
  assert.deepEqual((entries as Turn[]).map(({ title }) => title), ["one", "two", "three"]);
  assert.deepEqual((entries as Turn[]).map(idsOf), [["c2"], ["c4"], ["c6"]]);
});

test("a session that is gone is named in the place of its turns (TS-022)", () => {
  const stage = stageOf("a", 0, undefined, { sessions: ["s1", "s2", "s3"] });
  const [entries] = entriesOf(
    [stage],
    [
      { sessionId: "s1", events: undefined },
      { sessionId: "s2", events: [messageAt(5, "later")] },
      { sessionId: "s3", events: undefined },
    ],
  );
  assert.deepEqual(
    entries!.map((entry) => (entry.kind === StageEntryKind.Turn ? entry.title : entry.sessionId)),
    ["s1", "later", "s3"],
  );
});

test("an interrupted turn says so (TS-024)", () => {
  const interruption = { kind: SessionEventKind.Interrupted, id: "i", time: at(4) } as const;
  const [turns] = turnsOf(
    [stageOf("a", 0)],
    [messageAt(1, "go"), commandAt(2, "a"), commandAt(3, "b"), interruption, messageAt(5, "again")],
  );
  assert.deepEqual(turns!.map(({ isInterrupted }) => isInterrupted), [true, false]);
  assert.deepEqual(idsOf(turns![0]), ["c2", "c3"]);
});

test("only the last turn of an ongoing stage waits, until the reviewer answers (TS-005, BR-003)", () => {
  const events = [messageAt(1, "go"), nameAt(2, "a", "Build it", "Review the service layer")];
  const waiting = (stage: StageRecord, more: SessionEvent[] = []) =>
    turnsOf([stage], [...events, ...more])[0]!.map(({ isWaiting }) => isWaiting);
  assert.deepEqual(waiting(stageOf("a", 0)), [true]);
  assert.deepEqual(waiting(stageOf("a", 0), [messageAt(3, "Looks good")]), [false, false]);
  assert.deepEqual(waiting(stageOf("a", 0, 10)), [false]);
});

test("a requested change is one turn more in the same stage (TS-038, BR-006)", () => {
  const [turns] = turnsOf([stageOf("a", 0)], [messageAt(1, "go"), changeAt(2), messageAt(3, "rename it to Price"), changeAt(4)]);
  assert.equal(turns!.length, 2);
});

test("a turn between two stages appears in none (TS-044, BR-023)", () => {
  const [first, second] = turnsOf(
    [stageOf("use-cases", 0, 10), stageOf("missing-test", 30, undefined, { isAdHoc: true })],
    [messageAt(1, "go"), messageAt(15, "what is a hook?"), messageAt(25, "add a missing test first"), changeAt(31)],
  );
  assert.deepEqual([first, second].map((turns) => turns!.map(({ message }) => message)), [["go"], ["add a missing test first"]]);
  assert.equal(second![0]?.continuesMessage, false);
});

test("a violation that is fixed after the report still counts, and the scans are steps of the turn (TS-045, BR-019)", () => {
  const [turns] = turnsOf(
    [stageOf("a", 0)],
    [messageAt(1, "go"), changeAt(2), changeAt(3, "tax.ts"), changeAt(5), messageAt(7, "thanks")],
    [...runAt(4, { "price.ts": ["// one"], "tax.ts": [] }), ...runAt(6, { "price.ts": [] })],
  );
  assert.deepEqual(turns!.map(({ violationCount }) => violationCount), [1, 0]);
  assert.deepEqual(idsOf(turns![0]), ["f2", "f3", "r4:scan", "f5", "r6:scan"]);
  assert.deepEqual(
    turns![0]!.steps.flatMap((step) => (step.kind === StepKind.Hook ? [step.outcome] : [])),
    [
      { kind: HookOutcomeKind.Scanned, files: ["price.ts", "tax.ts"], violationCount: 1 },
      { kind: HookOutcomeKind.Scanned, files: ["price.ts"], violationCount: 0 },
    ],
  );
});

test("an older scan that ran right after a change is still shown there (FR-006)", () => {
  const [turns] = turnsOf([stageOf("a", 0)], [messageAt(1, "go"), changeAt(2), commandAt(3, "ls")], [scanAt(2, ["// one"])]);
  assert.deepEqual(idsOf(turns![0]), ["f2", "f2:scan", "c3"]);
  assert.equal(turns![0]?.violationCount, 1);
});

test("a scan at the end of the turn belongs to the stage that is ongoing then (BR-006)", () => {
  const [first, second] = turnsOf(
    [stageOf("a", 0, 5), stageOf("b", 6)],
    [messageAt(1, "go"), changeAt(2), changeAt(7, "tax.ts")],
    [scanAt(4, ["// x"], { stepId: undefined }), ...runAt(8, { "price.ts": ["// x"], "tax.ts": ["// y"] })],
  );
  assert.deepEqual([idsOf(first![0]), idsOf(second![0])], [["f2"], ["f7", "r8:scan"]]);
  assert.deepEqual([first![0]?.violationCount, second![0]?.violationCount], [1, 1]);
});

test("a violation that stays counts once, and again when it comes back (TS-046, BR-020)", () => {
  const seconds = [2, 3, 4, 5];
  const [turns] = turnsOf(
    [stageOf("a", 0)],
    seconds.flatMap((second) => [messageAt(second - 0.5, "go"), changeAt(second)]),
    [scanAt(2, ["// tax"]), scanAt(3, ["// tax"]), scanAt(4, []), scanAt(5, ["// tax"])],
  );
  assert.deepEqual(turns!.map(({ violationCount }) => violationCount), [1, 0, 0, 1]);
});

test("two equal violations in one file are two violations, and another file has its own (BR-020)", () => {
  const [turns] = turnsOf(
    [stageOf("a", 0)],
    [messageAt(1, "go"), changeAt(2), changeAt(3), changeAt(4, "tax.ts")],
    [scanAt(2, ["// x"]), scanAt(3, ["// x", "// x"]), scanAt(4, ["// x"], { file: "tax.ts" })],
  );
  assert.equal(turns![0]?.violationCount, 3);
});

test("a scan passes on the exit code of its hook, and an older scan has none (FR-006)", () => {
  const [turns] = turnsOf(
    [stageOf("a", 0)],
    [messageAt(1, "go"), changeAt(2), changeAt(3)],
    [scanAt(2, ["// x"], { exitCode: 2 }), scanAt(3, [])],
  );
  const hooks = turns![0]!.steps.filter((step) => step.kind === StepKind.Hook);
  assert.deepEqual(hooks.map((step) => step.kind === StepKind.Hook && step.exitCode), [2, undefined]);
});

test("a code file without a scan is never called clean, and other files need none (TS-048, BR-021)", () => {
  const failed = {
    kind: SessionEventKind.StepRan,
    id: "x",
    time: at(5),
    step: { kind: StepKind.FileChange, id: "x", path: "b.ts", result: FileChangeResult.Failed, added: 0, removed: 0 },
  } as const;
  const events = [messageAt(1, "go"), changeAt(2, "a.tsx"), changeAt(3, "a.md"), failed, changeAt(6, "c.ts"), messageAt(9, "next")];
  const [turns] = turnsOf([stageOf("a", 0)], events, [...runAt(1.5, { "a.tsx": [] }), ...runAt(8, { "c.ts": [] })]);
  assert.deepEqual(idsOf(turns![0]), ["r1.5:scan", "f2", "f2:scan", "f3", "x", "f6", "r8:scan"]);
  const scan = turns![0]?.steps[2];
  assert.deepEqual(scan?.kind === StepKind.Hook && scan.outcome, { kind: HookOutcomeKind.NotScanned });
});

test("a turn that is still going on does not miss its scan yet, and a later scan makes up for an interrupted turn (BR-021)", () => {
  const events = [messageAt(1, "go"), changeAt(2)];
  assert.deepEqual(idsOf(turnsOf([stageOf("a", 0)], events)[0]![0]), ["f2"]);
  const later = [...events, messageAt(3, "go on"), changeAt(4, "tax.ts")];
  assert.deepEqual(idsOf(turnsOf([stageOf("a", 0)], later)[0]![0]), ["f2", "f2:scan"]);
  assert.deepEqual(idsOf(turnsOf([stageOf("a", 0)], later, runAt(5, { "price.ts": [], "tax.ts": [] }))[0]![0]), ["f2"]);
});

test("a violation that only the session knows is shown and counted once (TS-049)", () => {
  const reported = scanAt(2, ["// tax"], { id: "reported" });
  const events = [messageAt(1, "go"), changeAt(2, "price.ts", reported)];
  assert.equal(turnsOf([stageOf("a", 0)], events)[0]![0]?.violationCount, 1);
  assert.equal(turnsOf([stageOf("a", 0)], events, [scanAt(2, ["// tax"])])[0]![0]?.violationCount, 1);
});

test("a violation found by the checks counts in the turn that ran them (TS-050, BR-019)", () => {
  const byChecks = scanAt(6, ["// tax"], { stepId: undefined });
  const [turns] = turnsOf(
    [stageOf("a", 0)],
    [messageAt(1, "go"), commandAt(2, "sed"), messageAt(5, "check"), commandAt(5.5, "stage check")],
    [byChecks],
  );
  assert.deepEqual(turns!.map(({ violationCount }) => violationCount), [0, 1]);
});
