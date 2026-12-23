import { expect, test } from "vitest";
import { ApprovalActionKind } from "../domain/approval/approval-action-kind.ts";
import { MessageType } from "../domain/message/message-type.ts";
import type { ServerMessage } from "../domain/message/server-message.ts";
import { ApprovalStatus } from "./approval-status.ts";
import { applyServerMessage } from "./apply-server-message.ts";
import { ExchangeKind } from "./exchange-kind.ts";
import { ExchangePartKind } from "./exchange-part-kind.ts";
import { ExchangeStatus } from "./exchange-status.ts";
import type { Exchange } from "./exchange.ts";

const exchangeId = "newest";
const older: Exchange = {
  id: "older",
  kind: ExchangeKind.Prompt,
  prompt: "What's 2+2?",
  parts: [{ kind: ExchangePartKind.Text, text: "4." }],
  status: ExchangeStatus.Complete,
  startedAt: 0,
  finishedAt: 1000,
};
const newest: Exchange = { id: exchangeId, kind: ExchangeKind.Prompt, prompt: "Run it", parts: [], status: ExchangeStatus.Working, startedAt: 2000 };
const action = { kind: ApprovalActionKind.Command, command: "echo hi > hi.txt" } as const;
const request: ServerMessage = { type: MessageType.ApprovalRequest, exchangeId, requestId: "r1", action };

function chunk(text: string): ServerMessage {
  return { type: MessageType.ReplyChunk, exchangeId, text };
}

function after(...messages: ServerMessage[]): Exchange {
  return messages.reduce((exchanges, message) => applyServerMessage(exchanges, message, 9000), [newest, older])[0]!;
}

test("adds text to its own exchange only", () => {
  const result = applyServerMessage([newest, older], chunk("Paris"), 3000);
  expect(result).toEqual([{ ...newest, parts: [{ kind: ExchangePartKind.Text, text: "Paris" }] }, older]);
});

test("finishes the exchange when the reply is complete", () => {
  const finished = after(chunk("Hi"), { type: MessageType.ReplyComplete, exchangeId });
  expect(finished).toMatchObject({ status: ExchangeStatus.Complete, finishedAt: 9000 });
});

test("keeps text and actions in the order they came", () => {
  const resolved: ServerMessage = { type: MessageType.ApprovalResolved, exchangeId, requestId: "r1", approved: true };
  expect(after(chunk("I'll "), chunk("run it."), request, resolved, chunk("\n\n"), chunk("Done.")).parts).toEqual([
    { kind: ExchangePartKind.Text, text: "I'll run it." },
    { kind: ExchangePartKind.Approval, requestId: "r1", action, status: ApprovalStatus.Approved },
    { kind: ExchangePartKind.Text, text: "Done." },
  ]);
});

test("marks only the declined request as declined", () => {
  const { parts } = after(
    request,
    { ...request, requestId: "r2" },
    { type: MessageType.ApprovalResolved, exchangeId, requestId: "r2", approved: false },
  );
  expect(parts).toMatchObject([{ status: ApprovalStatus.Waiting }, { status: ApprovalStatus.Declined }]);
});

test("shows a blocked action next to the reply (TS-027)", () => {
  const { parts, status } = after(chunk("I tried."), { type: MessageType.ToolDenied, exchangeId, message: "Blocked" });
  expect(parts).toEqual([
    { kind: ExchangePartKind.Text, text: "I tried." },
    { kind: ExchangePartKind.Notice, text: "Blocked" },
  ]);
  expect(status).toBe(ExchangeStatus.Working);
});

test("an error keeps the reply so far and declines what was waiting", () => {
  const failed = after(chunk("Half a"), request, { type: MessageType.Error, exchangeId, message: "broken" });
  expect(failed.status).toBe(ExchangeStatus.Failed);
  expect(failed.parts).toMatchObject([
    { text: "Half a" },
    { status: ApprovalStatus.Declined },
    { kind: ExchangePartKind.Notice, text: "broken" },
  ]);
});
