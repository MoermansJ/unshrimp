import { test } from "node:test";
import assert from "node:assert/strict";
import { encodeServerMessage } from "./encode.ts";
import { MessageType } from "../../../domain/message/message-type.ts";
import { ApprovalActionKind } from "../../../domain/approval/approval-action-kind.ts";
import { CommandOutcomeKind } from "../../../domain/command/command-outcome-kind.ts";
import type { ServerMessage } from "../../../domain/message/server-message.ts";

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
