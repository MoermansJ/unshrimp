import { expect, test } from "vitest";
import { ExchangeStatus } from "../conversation/exchange-status.ts";
import type { Exchange } from "../conversation/exchange.ts";
import { SessionStatus } from "./session-status.ts";
import { summarizeSession } from "./summarize-session.ts";

function exchange(status: ExchangeStatus, overrides: Partial<Exchange> = {}): Exchange {
  return { id: "e", prompt: "Fix login", reply: "", status, startedAt: 0, ...overrides };
}

test("shows an empty session as ready", () => {
  expect(summarizeSession([])).toMatchObject({ title: "New session", status: SessionStatus.Ready });
});

test("follows the newest exchange (BR-027)", () => {
  const older = exchange(ExchangeStatus.Failed);

  expect(summarizeSession([exchange(ExchangeStatus.Working), older]).status).toBe(SessionStatus.Working);
  expect(summarizeSession([exchange(ExchangeStatus.Complete), older]).status).toBe(SessionStatus.Done);
  expect(summarizeSession([exchange(ExchangeStatus.Denied), older]).status).toBe(SessionStatus.Done);
  expect(summarizeSession([older, exchange(ExchangeStatus.Complete)]).status).toBe(SessionStatus.Error);
});

test("stays working while an older exchange is still running (BR-027)", () => {
  const summary = summarizeSession([exchange(ExchangeStatus.Complete), exchange(ExchangeStatus.Working)]);

  expect(summary.status).toBe(SessionStatus.Working);
});

test("takes its title from the first prompt and its preview from the last line of the newest reply", () => {
  const summary = summarizeSession([
    exchange(ExchangeStatus.Complete, { prompt: "commit and push", reply: "Done.\nPushed to main\n" }),
    exchange(ExchangeStatus.Complete, { prompt: "Fix login", reply: "Fixed." }),
  ]);

  expect(summary).toMatchObject({ title: "Fix login", preview: "Pushed to main" });
});
