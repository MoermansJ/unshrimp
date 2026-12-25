import { expect, test } from "vitest";
import { ApprovalStatus } from "../conversation/approval-status.ts";
import { ExchangeKind } from "../conversation/exchange-kind.ts";
import { ExchangePartKind } from "../conversation/exchange-part-kind.ts";
import { ExchangeStatus } from "../conversation/exchange-status.ts";
import type { Exchange } from "../conversation/exchange.ts";
import { ApprovalActionKind } from "../domain/approval/approval-action-kind.ts";
import { SessionStatus } from "./session-status.ts";
import { summarizeSession } from "./summarize-session.ts";

function exchange(status: ExchangeStatus, overrides: Partial<Exchange> = {}): Exchange {
  return { id: "e", kind: ExchangeKind.Prompt, prompt: "Fix login", parts: [], status, startedAt: 0, ...overrides };
}

function text(value: string) {
  return { kind: ExchangePartKind.Text, text: value } as const;
}

test("says what needs an answer, until it is answered (BR-027, TS-051)", () => {
  const request = {
    kind: ExchangePartKind.Approval,
    requestId: "r1",
    action: { kind: ApprovalActionKind.Command, command: "npm test" },
    status: ApprovalStatus.Waiting,
  } as const;
  const queued = exchange(ExchangeStatus.Working);
  expect(summarizeSession([queued, exchange(ExchangeStatus.Working, { parts: [request] })])).toMatchObject({
    status: SessionStatus.NeedsYou,
    preview: "Run npm test? Waiting for approval",
  });
  const approved = { ...request, status: ApprovalStatus.Approved };
  expect(summarizeSession([exchange(ExchangeStatus.Working, { parts: [approved] })]).status).toBe(SessionStatus.Working);
});

test("shows an empty session as ready", () => {
  expect(summarizeSession([])).toMatchObject({ title: "New session", status: SessionStatus.Ready });
});

test("follows the newest exchange (BR-027)", () => {
  const older = exchange(ExchangeStatus.Failed);

  expect(summarizeSession([exchange(ExchangeStatus.Working), older]).status).toBe(SessionStatus.Working);
  expect(summarizeSession([exchange(ExchangeStatus.Complete), older]).status).toBe(SessionStatus.Done);
  expect(summarizeSession([older, exchange(ExchangeStatus.Complete)]).status).toBe(SessionStatus.Error);
});

test("stays working while an older exchange is still running (BR-027)", () => {
  const summary = summarizeSession([exchange(ExchangeStatus.Complete), exchange(ExchangeStatus.Working)]);

  expect(summary.status).toBe(SessionStatus.Working);
});

test("takes its title from the first prompt and its preview from the last line of the newest reply", () => {
  const summary = summarizeSession([
    exchange(ExchangeStatus.Complete, { prompt: "commit and push", parts: [text("Done.\nPushed to main\n")] }),
    exchange(ExchangeStatus.Complete, { prompt: "Fix login", parts: [text("Fixed.")] }),
  ]);

  expect(summary).toMatchObject({ title: "Fix login", preview: "Pushed to main" });
});
