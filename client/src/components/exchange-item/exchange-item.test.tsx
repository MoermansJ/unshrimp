import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { ExchangeStatus } from "../../conversation/exchange-status.ts";
import type { Exchange } from "../../conversation/exchange.ts";
import { ExchangeItem } from "./exchange-item.tsx";

const working: Exchange = {
  id: "e1",
  prompt: "commit and push",
  reply: "Pushed",
  status: ExchangeStatus.Working,
  startedAt: 0,
};

afterEach(cleanup);

test("puts the reply above its prompt, as in Draft 2 (BR-025)", () => {
  render(<ExchangeItem exchange={working} />);

  const position = screen.getByText("Pushed").compareDocumentPosition(screen.getByText("commit and push"));
  expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

test("shows that Claude is working, and afterwards how long it took", () => {
  const { rerender } = render(<ExchangeItem exchange={working} />);
  expect(screen.getByText("Working…")).toBeTruthy();

  rerender(<ExchangeItem exchange={{ ...working, status: ExchangeStatus.Complete, finishedAt: 114_000 }} />);
  expect(screen.queryByText("Working…")).toBeNull();
  expect(screen.getByText(/Worked for 1m 54s · done/)).toBeTruthy();
});
