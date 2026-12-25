import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "../../app/app.tsx";
import { ApprovalActionKind } from "../../domain/approval/approval-action-kind.ts";
import { CommandOutcomeKind } from "../../domain/command/command-outcome-kind.ts";
import type { ClientMessage } from "../../domain/message/client-message.ts";
import { MessageType } from "../../domain/message/message-type.ts";
import type { ServerMessage } from "../../domain/message/server-message.ts";
import type { StageListMessage } from "../../domain/message/stage-list-message.ts";
import { CheckResult } from "../../domain/stage/check-result.ts";
import { DiffLineKind } from "../../domain/stage/diff/diff-line-kind.ts";
import { StageDiffKind } from "../../domain/stage/diff/stage-diff-kind.ts";
import type { StageDiff } from "../../domain/stage/diff/stage-diff.ts";
import type { StageDetails } from "../../domain/stage/stage-details.ts";
import { StageEntryKind } from "../../domain/stage/stage-entry-kind.ts";
import { StageStatus } from "../../domain/stage/stage-status.ts";
import { FileChangeResult } from "../../domain/stage/step/file-change-result.ts";
import { HookOutcomeKind } from "../../domain/stage/step/hook-outcome-kind.ts";
import type { Step } from "../../domain/stage/step/step.ts";
import type { StepContent } from "../../domain/stage/step/step-content.ts";
import { StepContentKind } from "../../domain/stage/step/step-content-kind.ts";
import { StepKind } from "../../domain/stage/step/step-kind.ts";
import type { Turn } from "../../domain/stage/turn.ts";

class FakeWebSocket extends EventTarget {
  static readonly OPEN = 1;
  static latest: FakeWebSocket;
  readyState = FakeWebSocket.OPEN;
  sent: ClientMessage[] = [];

  constructor() {
    super();
    FakeWebSocket.latest = this;
  }

  send(data: string): void {
    this.sent.push(JSON.parse(data));
  }

  close(): void {
    this.readyState = 3;
    this.dispatchEvent(new Event("close"));
  }
}

class FakeResizeObserver {
  observe(): void {}
  disconnect(): void {}
}

beforeEach(() => {
  vi.stubGlobal("WebSocket", FakeWebSocket);
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  render(<App />);
  receive({ type: MessageType.SessionList, projectFolder: "C:\\demo", sessions: [] });
  receive({ type: MessageType.SessionOpened, history: [] });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function receive(message: ServerMessage): void {
  act(() => {
    FakeWebSocket.latest.dispatchEvent(new MessageEvent("message", { data: JSON.stringify(message) }));
  });
}

const sent = () => FakeWebSocket.latest.sent;
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const turnHeads = () => within(screen.getByRole("region", { name: "Turns, first to last" })).getAllByRole("button", { name: /step/ });

function turn(id: string, changes: Partial<Turn> = {}): Turn {
  return {
    kind: StageEntryKind.Turn,
    id,
    title: `Title ${id}`,
    message: `Message ${id}`,
    continuesMessage: false,
    steps: [],
    violationCount: 0,
    isWaiting: false,
    isInterrupted: false,
    ...changes,
  };
}

function stage(name: string, changes: Partial<StageDetails> = {}): StageDetails {
  return {
    id: name,
    name,
    isAdHoc: false,
    status: StageStatus.Finished,
    needsReviewer: false,
    turnCount: 1,
    violationCount: 0,
    checks: [{ name: "Tests", result: CheckResult.Passed }],
    repository: "shop",
    isRepositoryFound: true,
    commits: { before: "a1b2c3d4e5f6", after: "b2c3d4e5f6a7" },
    startedFrom: ["use-cases.md"],
    entries: [turn("t1")],
    ...changes,
  };
}

function show(selected: StageDetails, changes: Partial<StageListMessage> = {}): void {
  if (screen.queryByRole("region", { name: "Stages" }) === null) {
    click("Stages");
  }
  receive({
    type: MessageType.StageList,
    features: ["checkout"],
    unreadableRecords: [],
    feature: "checkout",
    stages: [selected],
    selected,
    ...changes,
  });
}

function showSteps(...steps: Step[]): void {
  show(stage("Service logic", { entries: [turn("t1", { steps })] }));
}

function receiveContent(stepId: string, content: StepContent): void {
  receive({ type: MessageType.StepContent, feature: "checkout", stageId: "Service logic", stepId, content });
}

function receiveDiff(diff: StageDiff): void {
  receive({ type: MessageType.StageDiff, feature: "checkout", stageId: "Service logic", diff });
}

test("the stages are listed with their counts and states (TS-001)", () => {
  const stages = [
    stage("Requirements", { turnCount: 3 }),
    stage("Trace old prices", { isAdHoc: true, violationCount: 2 }),
    stage("Service logic", { status: StageStatus.Ongoing, needsReviewer: true }),
    stage("Page", { status: StageStatus.Ongoing }),
  ];
  show(stages[2], { stages });
  const list = screen.getByRole("region", { name: "Stages" });
  expect(list.textContent).toContain("checkout2 stages done, 2 ongoing");
  expect(within(list).getAllByRole("button").map(({ textContent }) => textContent)).toEqual([
    "Requirementsfinished3 turns",
    "Trace old pricesad hocfinished1 turn2 violations",
    "Service logicneeds you1 turn",
    "Pageongoing1 turn",
  ]);
  expect(within(list).getByRole("button", { name: /Service logic/ }).getAttribute("aria-current")).toBe("true");
  click(/Trace old prices/);
  expect(sent().at(-1)).toEqual({ type: MessageType.ShowStages, feature: "checkout", stageId: "Trace old prices" });
});

test("the header shows what the stage is based on (TS-003)", () => {
  show(stage("Use cases", { turnCount: 4, violationCount: 1 }));
  const header = screen.getByRole("region", { name: "Stage details" }).querySelector("header");
  expect(header?.textContent).toBe(
    "Use casesfinishedTests4 turns1 violationshop a1b2c3d → b2c3d4estarted from use-cases.md",
  );
});

test("a check that is not in order says why (TS-004)", () => {
  const checks = [
    { name: "ast-grep", result: CheckResult.Failed },
    { name: "Typecheck", result: CheckResult.OutOfDate },
    { name: "Tests", result: CheckResult.NotRun },
    { name: "Reviewed", result: CheckResult.Waiting },
  ];
  const ongoing = { status: StageStatus.Ongoing, commits: { before: "a1b2c3d4" }, checks };
  const shown = () => within(screen.getByRole("list", { name: "Checks" })).getAllByRole("listitem");
  show(stage("Service logic", ongoing));
  expect(shown().at(-1)?.textContent).toBe("Reviewednot yet");
  show(stage("Service logic", { ...ongoing, needsReviewer: true }));
  expect(shown().map(({ textContent }) => textContent)).toEqual([
    "ast-grepfailed",
    "Typecheckout of date",
    "Testsnot yet",
    "Reviewedwaiting for you",
  ]);
  expect(screen.getByRole("button", { name: "a1b2c3d → working tree" })).toBeTruthy();
});

test("switching views leaves the session as it is (TS-006, BR-005)", () => {
  const input = screen.getByLabelText("Message");
  fireEvent.change(input, { target: { value: "Fix login" } });
  fireEvent.keyDown(input, { key: "Enter" });
  const { exchangeId } = sent().at(-1) as { exchangeId: string };
  const action = { kind: ApprovalActionKind.Command, command: "npm test" } as const;
  receive({ type: MessageType.ApprovalRequest, exchangeId, requestId: "r1", action });
  fireEvent.change(input, { target: { value: "also check" } });
  const before = sent().length;

  show(stage("Requirements"));
  fireEvent.keyDown(document.body, { key: "Escape" });
  fireEvent.keyDown(document.body, { key: "Enter", ctrlKey: true });
  receive({ type: MessageType.ReplyChunk, exchangeId, text: "Still working." });
  click("CLI");

  expect(sent().slice(before).map(({ type }) => type)).toEqual([MessageType.ShowStages, MessageType.HideStages]);
  expect((screen.getByLabelText("Message") as HTMLTextAreaElement).value).toBe("also check");
  expect(screen.getByRole("region", { name: "Approval request" })).toBeTruthy();
  expect(screen.getByRole("log").textContent).toContain("Still working.");
});

test("coming back to the stages shows the stage that was selected", () => {
  show(stage("Requirements"));
  click("CLI");
  click("Stages");
  expect(sent().at(-1)).toEqual({ type: MessageType.ShowStages, feature: "checkout", stageId: "Requirements" });
});

test("the keys of the start screen do nothing while the stages are shown (BR-005)", () => {
  const session = { id: "s1", title: "Old session", lastUsedAt: 1 };
  receive({ type: MessageType.SessionList, projectFolder: "C:\\demo", sessions: [session] });
  show(stage("Requirements"));
  const before = sent().length;
  fireEvent.keyDown(document.body, { key: "ArrowDown" });
  fireEvent.keyDown(document.body, { key: "Enter" });
  expect(sent()).toHaveLength(before);
});

test("without a record the page says that there are no stages (TS-007)", () => {
  click("Stages");
  receive({ type: MessageType.StageList, features: [], unreadableRecords: [], stages: [] });
  expect(screen.getByText(/There are no stages yet/)).toBeTruthy();
});

test("another feature can be chosen from the menu on the name (TS-008)", () => {
  show(stage("Requirements"), { features: ["search", "checkout"] });
  click("Feature: checkout");
  fireEvent.keyDown(document.body, { key: "ArrowUp" });
  fireEvent.keyDown(document.body, { key: "Enter" });
  expect(sent().at(-1)).toEqual({ type: MessageType.ShowStages, feature: "search" });
});

test("a record that cannot be read is named (TS-009)", () => {
  show(stage("Requirements"), { unreadableRecords: ["stages/search.json"] });
  expect(screen.getByText("The record stages/search.json cannot be read.")).toBeTruthy();
  expect(screen.getByRole("button", { name: /Requirements/ })).toBeTruthy();
});

test("an unknown place of the repository is named (TS-010)", () => {
  show(stage("Requirements", { isRepositoryFound: false }));
  expect(screen.getByText(/not known where shop is on this computer/)).toBeTruthy();
  expect(turnHeads()).toHaveLength(1);
});

test("new work appears, and what is open stays open (TS-011, NFR-002)", () => {
  const command = (id: string): Step => ({ kind: StepKind.Command, id, command: `run ${id}` });
  const first = turn("t1", { steps: [command("c1")] });
  show(stage("Service logic", { entries: [first] }));
  click(/run c1/);
  receiveContent("c1", { kind: StepContentKind.Log, text: "the log" });
  const second = turn("t2", { steps: [command("c2")], isWaiting: true });
  show(stage("Service logic", { entries: [{ ...first, steps: [command("c1"), command("c3")] }, second] }));
  expect(screen.getByText("the log")).toBeTruthy();
  expect(screen.getByText("run c3")).toBeTruthy();
  expect(turnHeads().map((head) => head.getAttribute("aria-expanded"))).toEqual(["true", "false"]);
});

test("the turn that waits is open, or else the first (TS-014, BR-003)", () => {
  const waiting = turn("t3", { isWaiting: true, request: "Review the service layer" });
  show(stage("Service logic", { entries: [turn("t1"), turn("t2"), waiting] }));
  expect(turnHeads().map((head) => head.getAttribute("aria-expanded"))).toEqual(["false", "false", "true"]);
  expect(turnHeads()[2]?.textContent).toContain("waiting for you");
  expect(screen.getByText("Review the service layer").parentElement?.className).toContain("waiting");
  show(stage("Requirements", { entries: [turn("t1", { request: "Review it" }), turn("t2")] }));
  expect(turnHeads().map((head) => head.getAttribute("aria-expanded"))).toEqual(["true", "false"]);
  expect(screen.getByText("Review it").parentElement?.className).not.toContain("waiting");
  fireEvent.click(turnHeads()[0]!);
  expect(screen.queryByText("Message t1")).toBeNull();
});

test("each kind of step shows its own summary, and opens its details (TS-015, TS-016, BR-009, BR-010)", () => {
  showSteps(
    { kind: StepKind.Hook, id: "h1", name: "aiup-status", outcome: { kind: HookOutcomeKind.Ran } },
    { kind: StepKind.FileRead, id: "r1", path: "price.ts" },
    { kind: StepKind.Other, id: "o1", tool: "Grep", subject: "discount" },
    { kind: StepKind.FileChange, id: "f1", path: "price.ts", result: FileChangeResult.Changed, added: 2, removed: 1 },
    { kind: StepKind.Command, id: "c1", command: "npm test", outcome: { kind: CommandOutcomeKind.Exited, exitCode: 1 } },
  );
  expect([...document.querySelectorAll(".step")].map(({ textContent }) => textContent)).toEqual([
    "aiup-statushook",
    "Readprice.ts",
    "Grepdiscount",
    "Changeprice.ts+2 −1",
    "Commandnpm testexit 1",
  ]);
  expect(screen.queryByRole("button", { name: /Read|Grep/ })).toBeNull();

  click(/Change/);
  expect(sent().at(-1)).toEqual({ type: MessageType.OpenStep, feature: "checkout", stageId: "Service logic", stepId: "f1" });
  const lines = [
    { kind: DiffLineKind.Unchanged, text: "one", oldNumber: 1, newNumber: 1 },
    { kind: DiffLineKind.Removed, text: "two", oldNumber: 2 },
    { kind: DiffLineKind.Added, text: "2", newNumber: 2 },
  ];
  receiveContent("f1", { kind: StepContentKind.Diff, hunks: [{ lines }] });
  const shown = [...document.querySelectorAll(".diff-line")];
  expect(shown.map((line) => [line.getAttribute("data-numbers")?.trim().split(/\s+/), line.textContent])).toEqual([
    [["1", "1"], "  one"],
    [["2"], "− two"],
    [["2"], "+ 2"],
  ]);
  expect(shown.map(({ classList }) => classList[1])).toEqual(["unchanged", "removed", "added"]);

  click(/npm test/);
  receiveContent("c1", { kind: StepContentKind.Log, text: "\u001b[31mnot ok\u001b[0m" });
  expect(screen.getByText("not ok")).toBeTruthy();
  click(/npm test/);
  expect(screen.queryByText("not ok")).toBeNull();
});

test("a turn that carries on says so, and an interrupted one too (TS-018, TS-024)", () => {
  show(stage("Use cases", { entries: [turn("t1", { continuesMessage: true, isInterrupted: true })] }));
  expect(screen.getByText(/same message, the agent carried on/)).toBeTruthy();
  expect(screen.getByText("You interrupted this turn.")).toBeTruthy();
});

test("a missing session is named between the turns (TS-022)", () => {
  show(stage("Use cases", { entries: [{ kind: StageEntryKind.MissingSession, sessionId: "s1" }, turn("t2")] }));
  expect(screen.getByText(/The turns of session s1 cannot be shown/)).toBeTruthy();
  expect(turnHeads()[0]?.textContent).toMatch(/^1Title t2/);
});

test("a change that did not happen cannot be opened (TS-027)", () => {
  const change = { kind: StepKind.FileChange, path: "a.ts", added: 0, removed: 0 } as const;
  showSteps(
    { ...change, id: "f1", result: FileChangeResult.Failed },
    { ...change, id: "f2", result: FileChangeResult.Declined },
  );
  expect([...document.querySelectorAll(".step")].map(({ textContent }) => textContent)).toEqual([
    "Changea.tsfailed",
    "Changea.tsdeclined",
  ]);
  expect(screen.queryByRole("button", { name: /Change/ })).toBeNull();
});

test("scans show their violations, and a missing scan or log is named (TS-028, TS-045, TS-048, BR-021)", () => {
  const scan = (id: string, violationCount: number, files: string[]): Step => ({
    kind: StepKind.Hook,
    id,
    name: "ast-grep-scan",
    outcome: { kind: HookOutcomeKind.Scanned, files, violationCount },
  });
  showSteps(scan("a", 2, ["a.ts", "b.ts"]), scan("b", 0, ["src/price.ts"]), {
    kind: StepKind.Hook,
    id: "c",
    name: "ast-grep-scan",
    outcome: { kind: HookOutcomeKind.NotScanned },
  });
  expect([...document.querySelectorAll(".step .step-result")].map(({ textContent }) => textContent)).toEqual([
    "2 violations",
    "no violations",
    "not scanned",
  ]);
  expect([...document.querySelectorAll(".step .step-subject")].map(({ textContent }) => textContent)).toEqual([
    "2 files",
    "src/price.ts",
    "",
  ]);
  expect(screen.getByText("1 change not scanned")).toBeTruthy();
  click(/2 violations/);
  receiveContent("a", { kind: StepContentKind.Unavailable });
  expect(screen.getByText("The log is not available.")).toBeTruthy();
});

test("a hook shows its exit code next to its label, if it is known (FR-006)", () => {
  const hook = (id: string, kind: HookOutcomeKind.Ran | HookOutcomeKind.Failed, exitCode?: number): Step => ({
    kind: StepKind.Hook,
    id,
    name: "PostToolUse:Write",
    outcome: { kind },
    exitCode,
  });
  showSteps(hook("a", HookOutcomeKind.Ran, 0), hook("b", HookOutcomeKind.Failed, 1), hook("c", HookOutcomeKind.Failed));
  expect([...document.querySelectorAll(".step")].map(({ textContent }) => textContent)).toEqual([
    "PostToolUse:Writehookexit 0",
    "PostToolUse:Writehookexit 1failed",
    "PostToolUse:Writehookfailed",
  ]);
});

test("long logs and diffs open with 500 lines, and then show the rest (TS-029, NFR-003)", () => {
  showSteps(
    { kind: StepKind.Command, id: "c1", command: "npm test", outcome: { kind: CommandOutcomeKind.Exited, exitCode: 0 } },
    { kind: StepKind.FileChange, id: "f1", path: "a.ts", result: FileChangeResult.Changed, added: 10_000, removed: 0 },
  );
  click(/npm test/);
  receiveContent("c1", { kind: StepContentKind.Log, text: Array.from({ length: 10_000 }, (_, index) => `line ${index}`).join("\n") });
  expect(screen.getByText(/line 499$/)).toBeTruthy();
  click("Show the rest (9500 lines)");
  expect(screen.getByText(/line 9999$/)).toBeTruthy();

  click(/a\.ts/);
  const lines = Array.from({ length: 10_000 }, (_, index) => ({ kind: DiffLineKind.Added, text: `${index}`, newNumber: index + 1 }));
  receiveContent("f1", { kind: StepContentKind.Diff, hunks: [{ lines }] });
  expect(document.querySelectorAll(".diff-line")).toHaveLength(500);
  click("Show the rest (9500 lines)");
  expect(document.querySelectorAll(".diff-line")).toHaveLength(10_000);
});

test("the range opens everything that changed, and closes it again (TS-031, TS-034, BR-012)", () => {
  show(stage("Service logic"));
  click("a1b2c3d → b2c3d4e");
  expect(sent().at(-1)).toEqual({ type: MessageType.OpenStageDiff, feature: "checkout", stageId: "Service logic" });
  const hunks = [{ lines: [{ kind: DiffLineKind.Added, text: "new", newNumber: 1 }] }];
  receiveDiff({
    kind: StageDiffKind.Files,
    files: [
      { path: "tax.ts", isText: true, added: 1, removed: 0, hunks },
      { path: "logo.png", isText: false, added: 0, removed: 0, hunks: [] },
    ],
  });
  expect(screen.getByText("changed, not text")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /logo/ })).toBeNull();
  click(/tax\.ts/);
  expect(document.querySelector(".diff-line")?.textContent).toBe("+ new");
  receiveDiff({ kind: StageDiffKind.Files, files: [] });
  expect(screen.getByText("Nothing changed in this stage.")).toBeTruthy();
  click("a1b2c3d → b2c3d4e");
  expect(turnHeads()).toHaveLength(1);
});

test("a diff that is not available says why (TS-033)", () => {
  show(stage("Service logic"));
  click("a1b2c3d → b2c3d4e");
  receiveDiff({ kind: StageDiffKind.CommitMissing });
  expect(screen.getByText(/a commit of this stage no longer exists/)).toBeTruthy();
  receiveDiff({ kind: StageDiffKind.RepositoryMissing });
  expect(screen.getByText(/not known where the repository is/)).toBeTruthy();
});

test("a lost connection is named", () => {
  show(stage("Service logic"));
  act(() => FakeWebSocket.latest.close());
  expect(screen.getByRole("alert").textContent).toContain("The connection to the server was lost");
});

test("the view has nothing to approve, commit or send (C-005)", () => {
  show(stage("Service logic", { entries: [turn("t1", { isWaiting: true, request: "Review it" })] }));
  const view = document.querySelector<HTMLElement>(".stages-view")!;
  expect(view.querySelectorAll("input, textarea, form")).toHaveLength(0);
  expect(within(view).queryByRole("button", { name: /approve|commit |send/i })).toBeNull();
});
