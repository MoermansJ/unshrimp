import { test } from "node:test";
import assert from "node:assert/strict";
import { encodeServerMessage } from "./encode.ts";
import { MessageType } from "../../../domain/message/message-type.ts";
import { ApprovalActionKind } from "../../../domain/approval/approval-action-kind.ts";
import { CommandOutcomeKind } from "../../../domain/command/command-outcome-kind.ts";
import type { ServerMessage } from "../../../domain/message/server-message.ts";
import { CheckResult } from "../../../domain/stage/check-result.ts";
import { DiffLineKind } from "../../../domain/stage/diff/diff-line-kind.ts";
import { StageDiffKind } from "../../../domain/stage/diff/stage-diff-kind.ts";
import { StageEntryKind } from "../../../domain/stage/stage-entry-kind.ts";
import { StageStatus } from "../../../domain/stage/stage-status.ts";
import { FileChangeResult } from "../../../domain/stage/step/file-change-result.ts";
import { HookOutcomeKind } from "../../../domain/stage/step/hook-outcome-kind.ts";
import { StepContentKind } from "../../../domain/stage/step/step-content-kind.ts";
import { StepKind } from "../../../domain/stage/step/step-kind.ts";

test("round-trips every server message variant through JSON", () => {
  const messages: ServerMessage[] = [
    { type: MessageType.ReplyChunk, exchangeId: "e1", text: "Paris" },
    { type: MessageType.ReplyComplete, exchangeId: "e1" },
    {
      type: MessageType.ToolDenied,
      exchangeId: "e1",
      message: "bash needs approval; not available here.",
    },
    { type: MessageType.Error, exchangeId: "e1", message: "something went wrong" },
    {
      type: MessageType.ApprovalRequest,
      exchangeId: "e1",
      requestId: "r1",
      action: { kind: ApprovalActionKind.Command, command: "npm test", description: "Runs the tests" },
    },
    {
      type: MessageType.ApprovalRequest,
      exchangeId: "e1",
      requestId: "r2",
      action: {
        kind: ApprovalActionKind.FileEdit,
        path: "C:\\demo\\notes.txt",
        before: "red\n",
        after: "blue\n",
        everyOccurrence: false,
      },
    },
    {
      type: MessageType.ApprovalRequest,
      exchangeId: "e1",
      requestId: "r3",
      action: {
        kind: ApprovalActionKind.FileWrite,
        path: "C:\\demo\\hi.txt",
        content: "hi",
        replacesExisting: true,
      },
    },
    {
      type: MessageType.ApprovalRequest,
      exchangeId: "e1",
      requestId: "r4",
      action: { kind: ApprovalActionKind.Other, tool: "WebFetch", input: '{"url":"https://example.com"}' },
    },
    { type: MessageType.ApprovalResolved, exchangeId: "e1", requestId: "r1", approved: false },
    {
      type: MessageType.QuestionRequest,
      exchangeId: "e1",
      requestId: "r5",
      questions: [
        { text: "Which color?", topic: "Color", options: [{ label: "Blue", description: "Calm" }], allowsSeveral: false },
      ],
    },
    { type: MessageType.QuestionResolved, exchangeId: "e1", requestId: "r5", answers: ["Blue"] },
    { type: MessageType.QuestionResolved, exchangeId: "e1", requestId: "r6" },
    { type: MessageType.Suggestion, exchangeId: "e1", text: "run the tests" },
    { type: MessageType.ReplyStopped, exchangeId: "e1" },
    { type: MessageType.CommandInBackground, exchangeId: "e1" },
    { type: MessageType.InputStarted, exchangeId: "e1" },
    { type: MessageType.InputTakenBack, exchangeId: "e1" },
    { type: MessageType.CommandStarted, exchangeId: "e1", commandId: "c1", command: "npm test" },
    { type: MessageType.CommandOutput, exchangeId: "e1", commandId: "c1", text: "\u001b[32m2 passed\u001b[0m\r\n" },
    {
      type: MessageType.CommandEnded,
      exchangeId: "e1",
      commandId: "c1",
      outcome: { kind: CommandOutcomeKind.Exited, exitCode: 3 },
    },
    {
      type: MessageType.CommandEnded,
      exchangeId: "e1",
      commandId: "c2",
      outcome: { kind: CommandOutcomeKind.Stopped },
    },
  ];
  for (const message of messages) {
    assert.deepEqual(JSON.parse(encodeServerMessage(message)), message);
  }
});

test("round-trips stages with every kind of turn and step through JSON (TS-003, TS-015, TS-022)", () => {
  const summary = {
    id: "s2",
    name: "Trace old prices",
    isAdHoc: true,
    status: StageStatus.Ongoing,
    needsReviewer: true,
    turnCount: 1,
    violationCount: 1,
  };
  const list: ServerMessage = {
    type: MessageType.StageList,
    features: ["checkout", "search"],
    unreadableRecords: ["stages/broken.json"],
    feature: "checkout",
    stages: [summary],
    selected: {
      ...summary,
      checks: [
        { name: "Tests", result: CheckResult.Passed },
        { name: "Typecheck", result: CheckResult.NotRun },
        { name: "ast-grep", result: CheckResult.OutOfDate },
        { name: "Reviewed", result: CheckResult.Failed },
      ],
      repository: "shop",
      isRepositoryFound: true,
      commits: { before: "a1b2c3d" },
      startedFrom: ["use-cases.md"],
      entries: [
        { kind: StageEntryKind.MissingSession, sessionId: "old" },
        {
          kind: StageEntryKind.Turn,
          id: "t1",
          title: "Pin the prices",
          message: "Approved",
          continuesMessage: true,
          violationCount: 1,
          request: "Review it",
          isWaiting: true,
          isInterrupted: false,
          steps: [
            { kind: StepKind.Hook, id: "h1", name: "aiup-status", outcome: { kind: HookOutcomeKind.Ran } },
            { kind: StepKind.FileRead, id: "r1", path: "price.ts" },
            {
              kind: StepKind.FileChange,
              id: "c1",
              path: "price.ts",
              result: FileChangeResult.Changed,
              added: 2,
              removed: 1,
            },
            {
              kind: StepKind.Hook,
              id: "h2",
              name: "ast-grep-scan",
              outcome: { kind: HookOutcomeKind.Scanned, files: ["price.ts"], violationCount: 1 },
            },
            {
              kind: StepKind.Command,
              id: "b1",
              command: "npm test",
              outcome: { kind: CommandOutcomeKind.Exited, exitCode: 1 },
            },
            { kind: StepKind.Other, id: "o1", tool: "Grep", subject: "discount" },
          ],
        },
      ],
    },
  };
  assert.deepEqual(JSON.parse(encodeServerMessage(list)), list);
});

test("round-trips the content of a step and the diff of a stage through JSON (TS-026, TS-033, TS-034)", () => {
  const place = { feature: "checkout", stageId: "s2" };
  const lines = [
    { kind: DiffLineKind.Unchanged, text: "const a = 1;", oldNumber: 1, newNumber: 1 },
    { kind: DiffLineKind.Removed, text: "red" },
    { kind: DiffLineKind.Added, text: "blue" },
  ];
  const text = { path: "price.ts", isText: true, added: 1, removed: 1, hunks: [{ lines }] };
  const image = { path: "logo.png", isText: false, added: 0, removed: 0, hunks: [] };
  const messages: ServerMessage[] = [
    { type: MessageType.StepContent, ...place, stepId: "c1", content: { kind: StepContentKind.Diff, hunks: [{ lines }] } },
    { type: MessageType.StepContent, ...place, stepId: "b1", content: { kind: StepContentKind.Log, text: "1 failed" } },
    { type: MessageType.StepContent, ...place, stepId: "h1", content: { kind: StepContentKind.Unavailable } },
    { type: MessageType.StageDiff, ...place, diff: { kind: StageDiffKind.Files, files: [text, image] } },
    { type: MessageType.StageDiff, ...place, diff: { kind: StageDiffKind.CommitMissing } },
  ];
  for (const message of messages) {
    assert.deepEqual(JSON.parse(encodeServerMessage(message)), message);
  }
});
