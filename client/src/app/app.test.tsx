import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { MessageType } from "../domain/message/message-type.ts";
import type { ServerMessage } from "../domain/message/server-message.ts";
import { App } from "./app.tsx";

class FakeWebSocket extends EventTarget {
  static readonly OPEN = 1;
  static latest: FakeWebSocket;
  readyState = FakeWebSocket.OPEN;
  sent: { exchangeId: string; text: string }[] = [];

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

beforeEach(() => {
  vi.stubGlobal("WebSocket", FakeWebSocket);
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
  expect(screen.getAllByText(/connection to the server was lost/, { selector: ".exchange-reply" })).toHaveLength(2);
});
