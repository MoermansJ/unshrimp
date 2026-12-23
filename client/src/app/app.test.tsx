import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ApprovalActionKind } from "../domain/approval/approval-action-kind.ts";
import { MessageType } from "../domain/message/message-type.ts";
import type { ServerMessage } from "../domain/message/server-message.ts";
import { App } from "./app.tsx";

class FakeWebSocket extends EventTarget {
  static readonly OPEN = 1;
  static latest: FakeWebSocket;
  readyState = FakeWebSocket.OPEN;
  sent: { type: string; exchangeId: string; text: string }[] = [];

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
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function send(text: string): string {
  const input = screen.getByLabelText("Message");
  fireEvent.change(input, { target: { value: text } });
  fireEvent.keyDown(input, { key: "Enter" });
  return FakeWebSocket.latest.sent.at(-1)!.exchangeId;
}

function receive(message: ServerMessage): void {
  act(() => {
    FakeWebSocket.latest.dispatchEvent(new MessageEvent("message", { data: JSON.stringify(message) }));
  });
}

test("the sidebar status follows the conversation (BR-027)", () => {
  expect(screen.getByRole("status").textContent).toBe("ready");

  const exchangeId = send("Fix login");
  expect(screen.getByRole("status").textContent).toBe("working");

  receive({ type: MessageType.ReplyChunk, exchangeId, text: "Fixed." });
  receive({ type: MessageType.ReplyComplete, exchangeId });
  expect(screen.getByRole("status").textContent).toBe("done");
  expect(screen.getByTitle("Fix login")).toBeTruthy();
});

test("shows the newest exchange first", () => {
  send("What's 2+2?");
  send("What's the capital of France?");

  const [newest, older] = screen.getAllByRole("article");
  expect(newest?.textContent).toContain("What's the capital of France?");
  expect(older?.textContent).toContain("What's 2+2?");
});

test("shows a lost connection instead of working forever", () => {
  send("Tell me a story");
  act(() => FakeWebSocket.latest.close());
  expect(screen.getByRole("status").textContent).toBe("error");

  const input = screen.getByLabelText("Message");
  fireEvent.change(input, { target: { value: "hello?" } });
  fireEvent.keyDown(input, { key: "Enter" });

  expect(FakeWebSocket.latest.sent).toHaveLength(1);
  expect(screen.getAllByText(/connection to the server was lost/, { selector: ".exchange-notice" })).toHaveLength(2);
});

function ask(exchangeId: string, requestId: string, command: string): void {
  const action = { kind: ApprovalActionKind.Command, command } as const;
  receive({ type: MessageType.ApprovalRequest, exchangeId, requestId, action });
}

function answers(): unknown[] {
  return FakeWebSocket.latest.sent.filter((message) => message.type === MessageType.ApprovalAnswer);
}

test("a card shows the exact command and disappears once answered (TS-023, TS-051)", () => {
  const exchangeId = send("Run: echo hi > hi.txt");
  ask(exchangeId, "r1", "echo hi > hi.txt");
  const card = screen.getByRole("region", { name: "Approval request" });
  expect(card.textContent).toContain("echo hi > hi.txt");
  expect(screen.getByRole("status").textContent).toBe("needs you");

  fireEvent.click(screen.getByRole("button", { name: /Approve/ }));
  expect(answers()).toEqual([{ type: MessageType.ApprovalAnswer, requestId: "r1", approved: true }]);
  receive({ type: MessageType.ApprovalResolved, exchangeId, requestId: "r1", approved: true });
  expect(screen.queryByRole("region", { name: "Approval request" })).toBeNull();
  expect(screen.getByRole("status").textContent).toBe("working");
});

test("Esc declines and Ctrl+Enter approves, but only one request per key press (BR-012)", () => {
  const exchangeId = send("Run both");
  ask(exchangeId, "r1", "one");
  ask(exchangeId, "r2", "two");
  const input = screen.getByLabelText("Message");
  fireEvent.keyDown(input, { key: "Enter", ctrlKey: true });
  fireEvent.keyDown(input, { key: "Enter", ctrlKey: true, repeat: true });
  expect(answers()).toEqual([{ type: MessageType.ApprovalAnswer, requestId: "r1", approved: true }]);

  receive({ type: MessageType.ApprovalResolved, exchangeId, requestId: "r1", approved: true });
  fireEvent.keyDown(input, { key: "Escape" });
  expect(answers()).toHaveLength(2);
  expect(answers()[1]).toEqual({ type: MessageType.ApprovalAnswer, requestId: "r2", approved: false });
});

test("a prompt is never an answer, and Ctrl+Enter never sends the prompt being typed (BR-018, TS-036)", () => {
  const exchangeId = send("Run: echo hi > hi.txt");
  ask(exchangeId, "r1", "echo hi > hi.txt");
  send("yes");
  expect(answers()).toHaveLength(0);
  expect(screen.getByRole("region", { name: "Approval request" })).toBeTruthy();

  const input = screen.getByLabelText<HTMLTextAreaElement>("Message");
  fireEvent.change(input, { target: { value: "half a sentence" } });
  fireEvent.keyDown(input, { key: "Enter", ctrlKey: true });
  expect(input.value).toBe("half a sentence");
  expect(FakeWebSocket.latest.sent.filter((message) => message.type === MessageType.Prompt)).toHaveLength(2);
});

test("without a waiting card the shortcuts do nothing", () => {
  send("hi");
  fireEvent.keyDown(screen.getByLabelText("Message"), { key: "Escape" });
  expect(answers()).toHaveLength(0);
});

test("losing the connection removes the card and marks it as declined (BR-010, TS-020)", () => {
  ask(send("Run: echo hi > hi.txt"), "r1", "echo hi > hi.txt");
  act(() => FakeWebSocket.latest.close());
  expect(screen.queryByRole("region", { name: "Approval request" })).toBeNull();
  expect(screen.getByText(/· declined/)).toBeTruthy();
});

async function focusedMessage(): Promise<string> {
  await act(async () => {});
  const focused = screen.getByRole("log").querySelectorAll("[aria-current]");
  expect(focused).toHaveLength(1);
  return focused[0].textContent ?? "";
}

test("a new message takes the focus only from the newest one (BR-031, TS-061)", async () => {
  const list = screen.getByRole("log");
  send("first");
  expect(await focusedMessage()).toContain("first");
  send("second");
  expect(await focusedMessage()).toContain("second");

  fireEvent.keyDown(list, { key: "ArrowDown" });
  expect(await focusedMessage()).toContain("first");
  send("third");
  expect(await focusedMessage()).toContain("first");

  fireEvent.keyDown(list, { key: "Home" });
  send("fourth");
  expect(await focusedMessage()).toContain("fourth");
});

test("only a reply that is still being written is marked as busy (BR-033)", () => {
  const exchangeId = send("Say hi");
  const reply = () => screen.getByRole("article").getAttribute("aria-busy");
  receive({ type: MessageType.ReplyChunk, exchangeId, text: "hi" });
  expect(reply()).toBe("true");
  receive({ type: MessageType.ReplyComplete, exchangeId });
  expect(reply()).toBe("false");
});

test("the focus moves on when the focused card is answered (BR-031)", async () => {
  const exchangeId = send("Say hi");
  ask(exchangeId, "r1", "echo hi");
  expect(await focusedMessage()).toContain("echo hi");

  receive({ type: MessageType.ApprovalResolved, exchangeId, requestId: "r1", approved: true });
  expect(await focusedMessage()).toContain("Say hi");
});

test("the focus does not change which card the shortcuts answer (BR-032, TS-062)", async () => {
  const exchangeId = send("Say hi twice");
  ask(exchangeId, "r1", "echo one");
  ask(exchangeId, "r2", "echo two");
  fireEvent.keyDown(screen.getByRole("log"), { key: "Home" });
  fireEvent.keyDown(screen.getByRole("log"), { key: "ArrowDown" });
  expect(await focusedMessage()).toContain("echo two");

  fireEvent.keyDown(screen.getByRole("log"), { key: "Enter", ctrlKey: true });
  expect(answers()).toEqual([{ type: MessageType.ApprovalAnswer, requestId: "r1", approved: true }]);
});

test("queued input waits visibly and can be taken back into the input (BR-018, TS-032, TS-034)", () => {
  const first = send("Summarize ten files");
  const second = send("Write the summary in Dutch");
  const [queued] = screen.getAllByRole("article");
  expect(queued!.textContent).toContain("queued");

  fireEvent.click(screen.getByRole("button", { name: "Take back" }));
  expect(FakeWebSocket.latest.sent.at(-1)).toEqual({ type: MessageType.TakeBack, exchangeId: second });
  receive({ type: MessageType.InputTakenBack, exchangeId: second });
  const input = screen.getByLabelText<HTMLTextAreaElement>("Message");
  expect(input.value).toBe("Write the summary in Dutch");
  expect(document.activeElement).toBe(input);

  receive({ type: MessageType.ReplyComplete, exchangeId: first });
  const third = send("Write the summary in Dutch");
  expect(screen.queryByText("queued")).toBeNull();
  receive({ type: MessageType.InputStarted, exchangeId: third });
  expect(screen.getByRole("status").textContent).toBe("working");
});

test("Stop and Esc stop Claude only while it works, and Esc answers a card first (FR-004, TS-035)", () => {
  const stops = () => FakeWebSocket.latest.sent.filter(({ type }) => type === MessageType.Stop);
  const input = screen.getByLabelText("Message");
  fireEvent.keyDown(input, { key: "Escape" });
  expect(screen.queryByRole("button", { name: /Stop/ })).toBeNull();

  const exchangeId = send("Run ping");
  fireEvent.click(screen.getByRole("button", { name: /Stop/ }));
  fireEvent.keyDown(input, { key: "Escape" });
  expect(stops()).toEqual([
    { type: MessageType.Stop, exchangeId },
    { type: MessageType.Stop, exchangeId },
  ]);

  ask(exchangeId, "r1", "ping -t localhost");
  fireEvent.keyDown(input, { key: "Escape" });
  expect(stops()).toHaveLength(2);
  expect(answers()).toHaveLength(1);

  receive({ type: MessageType.ReplyStopped, exchangeId });
  expect(screen.getByText(/Stopped after/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: /Stop/ })).toBeNull();
});
