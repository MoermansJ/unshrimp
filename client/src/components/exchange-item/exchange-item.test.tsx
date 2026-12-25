import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ApprovalStatus } from "../../conversation/approval-status.ts";
import type { CommandPart } from "../../conversation/command-part.ts";
import { ExchangeKind } from "../../conversation/exchange-kind.ts";
import { ExchangePartKind } from "../../conversation/exchange-part-kind.ts";
import { ExchangeStatus } from "../../conversation/exchange-status.ts";
import type { Exchange } from "../../conversation/exchange.ts";
import { CommandOutcomeKind } from "../../domain/command/command-outcome-kind.ts";
import { ApprovalActionKind } from "../../domain/approval/approval-action-kind.ts";
import { ExchangeItem } from "./exchange-item.tsx";

const working: Exchange = {
  id: "e1",
  kind: ExchangeKind.Prompt,
  prompt: "commit and push",
  parts: [{ kind: ExchangePartKind.Text, text: "Pushed" }],
  status: ExchangeStatus.Working,
  startedAt: 0,
};

afterEach(cleanup);

test("puts the reply above its prompt, as in Draft 2 (BR-025)", () => {
  render(<ExchangeItem exchange={working} onTakeBack={vi.fn()} />);

  const position = screen.getByText("Pushed").compareDocumentPosition(screen.getByText("commit and push"));
  expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

test("shows that Claude is working, and afterwards how long it took", () => {
  const { rerender } = render(<ExchangeItem exchange={working} onTakeBack={vi.fn()} />);
  expect(screen.getByText("Working…")).toBeTruthy();

  rerender(<ExchangeItem exchange={{ ...working, status: ExchangeStatus.Complete, finishedAt: 114_000 }} onTakeBack={vi.fn()} />);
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
  const { rerender } = render(<ExchangeItem exchange={{ ...working, parts: [request] }} onTakeBack={vi.fn()} />);
  expect(screen.getByText(/· approved/)).toBeTruthy();
  expect(screen.getByText("C:\\demo\\notes.txt")).toBeTruthy();
  expect(screen.getByText("red").className).toContain("removed");
  expect(screen.getByText("blue").className).toContain("added");

  const declined = { ...request, status: ApprovalStatus.Declined };
  rerender(
    <ExchangeItem exchange={{ ...working, parts: [declined], status: ExchangeStatus.Complete, finishedAt: 7000 }} onTakeBack={vi.fn()} />,
  );
  expect(screen.getByText(/· declined/)).toBeTruthy();
  expect(screen.getByText(/Stopped because you declined · \d/)).toBeTruthy();
});

test("shows a command once and how it ended, and its output only after opening it (TS-023, TS-035)", () => {
  const action = { kind: ApprovalActionKind.Command, command: "npm test" } as const;
  const approval = { kind: ExchangePartKind.Approval, requestId: "r1", action, status: ApprovalStatus.Approved } as const;
  const command = { kind: ExchangePartKind.Command, commandId: "c1", command: "npm test", output: "2 failed\r\n" } as const;
  const show = (part: CommandPart) => <ExchangeItem exchange={{ ...working, parts: [approval, part] }} onTakeBack={vi.fn()} />;
  const { rerender } = render(show(command));
  const block = screen.getByRole("region", { name: "Command" });
  const toggle = screen.getByRole("button", { name: "Full command and output" });
  expect(block.textContent).toBe("$ npm testrunning");
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(toggle);
  expect(block.textContent).toBe("$ npm testrunning2 failed");
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  expect(screen.getAllByText(/npm test/)).toHaveLength(1);

  rerender(show({ ...command, outcome: { kind: CommandOutcomeKind.Exited, exitCode: 1 } }));
  expect(block.textContent).toContain("failed · exit code 1");
  rerender(show({ ...command, outcome: { kind: CommandOutcomeKind.Stopped } }));
  expect(block.textContent).toContain("stopped");
  expect(block.textContent).toContain("2 failed");
  fireEvent.click(toggle);
  expect(block.textContent).not.toContain("2 failed");
});
