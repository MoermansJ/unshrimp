import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { ApprovalStatus } from "../../conversation/approval-status.ts";
import { ExchangePartKind } from "../../conversation/exchange-part-kind.ts";
import { ExchangeStatus } from "../../conversation/exchange-status.ts";
import type { Exchange } from "../../conversation/exchange.ts";
import { ApprovalActionKind } from "../../domain/approval/approval-action-kind.ts";
import { ExchangeItem } from "./exchange-item.tsx";

const working: Exchange = {
  id: "e1",
  prompt: "commit and push",
  parts: [{ kind: ExchangePartKind.Text, text: "Pushed" }],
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

test("keeps an answered action in the reply, marked with the answer (TS-024, TS-029)", () => {
  const action = {
    kind: ApprovalActionKind.FileEdit,
    path: "C:\\demo\\notes.txt",
    before: "red",
    after: "blue",
    everyOccurrence: false,
  } as const;
  const request = { kind: ExchangePartKind.Approval, requestId: "r1", action, status: ApprovalStatus.Approved } as const;
  const { rerender } = render(<ExchangeItem exchange={{ ...working, parts: [request] }} />);
  expect(screen.getByText(/· approved/)).toBeTruthy();
  expect(screen.getByText("C:\\demo\\notes.txt")).toBeTruthy();
  expect(screen.getByText("red").className).toContain("removed");
  expect(screen.getByText("blue").className).toContain("added");

  const declined = { ...request, status: ApprovalStatus.Declined };
  rerender(
    <ExchangeItem exchange={{ ...working, parts: [declined], status: ExchangeStatus.Complete, finishedAt: 7000 }} />,
  );
  expect(screen.getByText(/· declined/)).toBeTruthy();
  expect(screen.getByText(/Stopped because you declined · \d/)).toBeTruthy();
});
