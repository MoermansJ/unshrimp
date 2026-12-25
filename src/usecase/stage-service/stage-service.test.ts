import { test } from "node:test";
import type { TestContext } from "node:test";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { MessageType } from "../../domain/message/message-type.ts";
import type { ServerMessage } from "../../domain/message/server-message.ts";
import type { StageListMessage } from "../../domain/message/stage-list-message.ts";
import { CheckResult } from "../../domain/stage/check-result.ts";
import { StageDiffKind } from "../../domain/stage/diff/stage-diff-kind.ts";
import type { FeatureRecord } from "../../domain/stage/record/feature-record.ts";
import { StageStatus } from "../../domain/stage/stage-status.ts";
import { StepContentKind } from "../../domain/stage/step/step-content-kind.ts";
import type { Scan } from "../port/outbound/scan-log-port/scan.ts";
import type { SessionEvent } from "../port/outbound/session-log-port/session-event.ts";
import { changeAt, commandAt, messageAt, nameAt, scanAt, stageOf } from "./stage-samples.ts";
import { StageService } from "./stage-service.ts";

const checkout: FeatureRecord = {
  feature: "checkout",
  stages: [
    stageOf("Requirements", 0, 10),
    stageOf("Use cases", 20, 30),
    stageOf("Trace old prices", 40, 50, { isAdHoc: true }),
    stageOf("Service logic", 60),
  ],
};

function setUp(t: TestContext, records: FeatureRecord[] = [checkout], refreshMs = 60_000) {
  const sent: ServerMessage[] = [];
  const world = {
    records,
    unreadable: [] as string[],
    events: [messageAt(1, "Start"), commandAt(2, "ls")] as SessionEvent[] | undefined,
    scans: [] as Scan[],
    isFound: true,
    tree: "t1",
  };
  const service = new StageService(
    { read: async () => ({ records: world.records, unreadable: world.unreadable }) },
    {
      read: async () => world.events,
      contentOf: async (_, stepId) => (stepId === "c2" ? { kind: StepContentKind.Log, text: "price.ts" } : undefined),
    },
    { read: async () => world.scans },
    {
      isFound: async () => world.isFound,
      currentTree: async () => world.tree,
      diff: async (repository, commits) => {
        assert.deepEqual([repository, commits.before], ["shop", "a1b2c3d"]);
        return { kind: StageDiffKind.Files, files: [] };
      },
    },
    { send: (message) => sent.push(message) },
    refreshMs,
  );
  t.after(() => service.hide());
  const newest = () => sent.at(-1) as StageListMessage;
  return { service, sent, world, newest };
}

test("the stages are listed in the order of the record, and the ongoing one is selected (TS-001, BR-001)", async (t) => {
  const { service, newest } = setUp(t);
  await service.show(undefined, undefined);
  const { feature, stages, selected } = newest();
  assert.equal(feature, "checkout");
  assert.deepEqual(
    stages.map(({ name, isAdHoc, status }) => [name, isAdHoc, status]),
    [
      ["Requirements", false, StageStatus.Finished],
      ["Use cases", false, StageStatus.Finished],
      ["Trace old prices", true, StageStatus.Finished],
      ["Service logic", false, StageStatus.Ongoing],
    ],
  );
  assert.equal(selected?.name, "Service logic");
});

test("other names and numbers of stages need no change, and the last one is selected if all are finished (TS-002)", async (t) => {
  const stages = [stageOf("Spike", 0, 1), stageOf("Banana", 2, 3), stageOf("Contract", 4, 5)];
  const { service, newest } = setUp(t, [{ feature: "fruit", stages }]);
  await service.show(undefined, undefined);
  assert.deepEqual(newest().stages.map(({ name }) => name), ["Spike", "Banana", "Contract"]);
  assert.equal(newest().selected?.name, "Contract");
});

test("the selected stage shows its checks, commits, documents and turns (TS-003)", async (t) => {
  const useCases = stageOf("Use cases", 0, 10, { startedFrom: ["requirements.md"], repository: "shop-aiup" });
  const { service, newest, world } = setUp(t, [{ feature: "checkout", stages: [useCases, stageOf("Next", 20)] }]);
  world.events = [messageAt(1, "Start"), changeAt(2), nameAt(3, "Use cases", "Draft them")];
  world.scans = [scanAt(2, ["// one"])];
  await service.show("checkout", "Use cases");
  const { selected } = newest();
  assert.deepEqual(
    [selected?.repository, selected?.commits, selected?.startedFrom, selected?.checks, selected?.turnCount, selected?.violationCount],
    ["shop-aiup", { before: "a1b2c3d", after: "b2c3d4e" }, ["requirements.md"], [{ name: "Tests", result: CheckResult.Passed }], 1, 1],
  );
});

test("a stage is ongoing while a check, the review or the commit is missing (TS-004, BR-002)", async (t) => {
  const failed = { checks: [{ name: "Tests", result: CheckResult.Failed }] };
  const stages = [
    stageOf("failed", 0, 1, failed),
    stageOf("no review", 2, 3, { review: undefined }),
    stageOf("no commit", 4, 5, { commits: { before: "a1b2c3d" } }),
    stageOf("done", 6, 7),
  ];
  const { service, newest } = setUp(t, [{ feature: "checkout", stages }]);
  await service.show(undefined, undefined);
  const { Ongoing, Finished } = StageStatus;
  assert.deepEqual(newest().stages.map(({ status }) => status), [Ongoing, Ongoing, Ongoing, Finished]);
});

test("a passed check is out of date once files changed after it (TS-004, TS-039)", async (t) => {
  const checks = [
    { name: "ast-grep", result: CheckResult.Passed, tree: "t0" },
    { name: "Tests", result: CheckResult.Failed, tree: "t0" },
    { name: "Typecheck", result: CheckResult.NotRun },
    { name: "Reviewed", result: CheckResult.Waiting },
  ];
  const { service, newest } = setUp(t, [{ feature: "checkout", stages: [stageOf("a", 0, undefined, { checks })] }]);
  await service.show(undefined, undefined);
  assert.deepEqual(
    newest().selected?.checks.map(({ result }) => result),
    [CheckResult.OutOfDate, CheckResult.Failed, CheckResult.NotRun, CheckResult.Waiting],
  );
});

test("without a record there are no stages (TS-007)", async (t) => {
  const { service, sent } = setUp(t, []);
  await service.show(undefined, undefined);
  assert.deepEqual(sent, [{ type: MessageType.StageList, features: [], unreadableRecords: [], stages: [] }]);
});

test("the feature worked on last comes first, and another can be chosen (TS-008)", async (t) => {
  const search = { feature: "search", stages: [stageOf("Requirements", 100)] };
  const { service, newest } = setUp(t, [checkout, search]);
  await service.show(undefined, undefined);
  assert.deepEqual([newest().features, newest().feature], [["search", "checkout"], "search"]);
  await service.show("checkout", undefined);
  assert.deepEqual([newest().feature, newest().stages.length], ["checkout", 4]);
});

test("a record that cannot be read is named next to the others (TS-009)", async (t) => {
  const { service, newest, world } = setUp(t);
  world.unreadable = ["stages/search.json"];
  await service.show(undefined, undefined);
  assert.deepEqual([newest().unreadableRecords, newest().feature], [["stages/search.json"], "checkout"]);
});

test("an unknown source repository does not hide the turns (TS-010)", async (t) => {
  const { service, newest, world } = setUp(t);
  world.isFound = false;
  await service.show("checkout", "Requirements");
  assert.deepEqual([newest().selected?.isRepositoryFound, newest().selected?.turnCount], [false, 1]);
});

test("a stage says that it needs the reviewer until there is an answer (TS-005, BR-003)", async (t) => {
  const { service, newest, world } = setUp(t);
  world.events = [messageAt(61, "go"), nameAt(62, "Service logic", "Build it", "Review the service layer")];
  await service.show(undefined, undefined);
  assert.deepEqual(newest().stages.map(({ needsReviewer }) => needsReviewer), [false, false, false, true]);
  world.events.push(messageAt(63, "Looks good"));
  await service.show(undefined, undefined);
  assert.equal(newest().stages[3]?.needsReviewer, false);
});

test("new work appears by itself, and the selected stage stays selected (TS-011, NFR-002)", async (t) => {
  const { service, sent, newest, world } = setUp(t, [checkout], 5);
  await service.show(undefined, undefined);
  await sleep(40);
  assert.equal(sent.length, 1);
  world.events = [...world.events!, messageAt(61, "go"), commandAt(62, "npm test")];
  world.records = [{ feature: "checkout", stages: [...checkout.stages, stageOf("Page", 90)] }];
  await sleep(40);
  assert.equal(sent.length, 2);
  assert.deepEqual([newest().stages.length, newest().selected?.name], [5, "Service logic"]);
  assert.equal(newest().stages[3]?.turnCount, 1);
  service.hide();
  world.events = [];
  await sleep(40);
  assert.equal(sent.length, 2);
});

test("a step opens with its content, or says that there is none (TS-028)", async (t) => {
  const { service, sent, world } = setUp(t);
  const place = { type: MessageType.StepContent, feature: "checkout", stageId: "Requirements" };
  await service.openStep("checkout", "Requirements", "c2");
  assert.deepEqual(sent.at(-1), { ...place, stepId: "c2", content: { kind: StepContentKind.Log, text: "price.ts" } });
  world.scans = [scanAt(2, ["// one"], { log: "1 error" }), scanAt(3, ["// two"])];
  await service.openStep("checkout", "Requirements", "f2:scan");
  assert.deepEqual(sent.at(-1), { ...place, stepId: "f2:scan", content: { kind: StepContentKind.Log, text: "1 error" } });
  world.scans.push(scanAt(4, [], { stepId: undefined, runId: "r4", log: "2 files" }));
  await service.openStep("checkout", "Requirements", "r4:scan");
  assert.deepEqual(sent.at(-1), { ...place, stepId: "r4:scan", content: { kind: StepContentKind.Log, text: "2 files" } });
  for (const stepId of ["f3:scan", "gone"]) {
    await service.openStep("checkout", "Requirements", stepId);
    assert.deepEqual(sent.at(-1), { ...place, stepId, content: { kind: StepContentKind.Unavailable } });
  }
});

test("the diff of a stage is read for the commits of its record (TS-031, BR-012)", async (t) => {
  const { service, sent } = setUp(t);
  await service.openDiff("checkout", "Use cases");
  const place = { type: MessageType.StageDiff, feature: "checkout" };
  assert.deepEqual(sent.at(-1), { ...place, stageId: "Use cases", diff: { kind: StageDiffKind.Files, files: [] } });
  await service.openDiff("checkout", "gone");
  assert.deepEqual(sent.at(-1), { ...place, stageId: "gone", diff: { kind: StageDiffKind.CommitMissing } });
});
