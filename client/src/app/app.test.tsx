import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ApprovalActionKind } from "../domain/approval/approval-action-kind.ts";
import { CommandOutcomeKind } from "../domain/command/command-outcome-kind.ts";
import { MessageType } from "../domain/message/message-type.ts";
import { ApprovalMode } from "../domain/settings/approval-mode.ts";
import { EffortLevel } from "../domain/settings/effort-level.ts";
import type { ModelChoice } from "../domain/settings/model-choice.ts";
import type { SessionSettings } from "../domain/settings/session-settings.ts";
import type { ServerMessage } from "../domain/message/server-message.ts";
import type { Question } from "../domain/question/question.ts";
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
  vi.useFakeTimers({ toFake: ["performance", "setTimeout", "clearTimeout"] });
  vi.stubGlobal("WebSocket", FakeWebSocket);
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  render(<App />);
  receive({ type: MessageType.SessionList, projectFolder: "C:\\demo", sessions: [] });
  receive({ type: MessageType.SessionOpened, history: [] });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function send(text: string): string {
  const input = screen.getByLabelText("Message");
  fireEvent.change(input, { target: { value: text } });
  fireEvent.keyDown(input, { key: "Enter" });
  return FakeWebSocket.latest.sent.at(-1)?.exchangeId ?? "";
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

const color: Question = {
  text: "Which color?",
  topic: "Color",
  options: [
    { label: "Green (Recommended)", description: "Fresh" },
    { label: "Blue", description: "Calm" },
  ],
  allowsSeveral: false,
};
const files: Question = {
  text: "Which files?",
  topic: "Files",
  options: ["a.txt", "b.txt", "c.txt"].map((label) => ({ label, description: "" })),
  allowsSeveral: true,
};

function askQuestion(exchangeId: string, requestId: string, ...questions: Question[]): void {
  receive({ type: MessageType.QuestionRequest, exchangeId, requestId, questions });
}

function givenAnswers(): unknown[] {
  return FakeWebSocket.latest.sent.filter((message) => message.type === MessageType.QuestionAnswer);
}

function wait(milliseconds: number): void {
  act(() => void vi.advanceTimersByTime(milliseconds));
}

function press(key: string): void {
  fireEvent.keyDown(document.querySelector("textarea") ?? document.body, { key });
}

function promptsSent(): string[] {
  return FakeWebSocket.latest.sent.filter(({ type }) => type === MessageType.Prompt).map(({ text }) => text);
}

test("a question is answered by moving the mark and pressing Enter (BR-035, TS-038)", () => {
  const exchangeId = send("Ask me");
  wait(1000);
  askQuestion(exchangeId, "r1", color);
  expect(screen.getByRole("status").textContent).toBe("asks you");
  expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
    ">1GreenRecommendedFresh",
    "2BlueCalm",
    "3Something elseType your answer in the box above.",
  ]);
  press("ArrowDown");
  expect(givenAnswers()).toEqual([]);
  press("Enter");
  expect(givenAnswers()).toEqual([{ type: MessageType.QuestionAnswer, requestId: "r1", answers: ["Blue"] }]);

  receive({ type: MessageType.QuestionResolved, exchangeId, requestId: "r1", answers: ["Blue"] });
  expect(screen.queryByRole("region", { name: "Question from Claude" })).toBeNull();
  expect(screen.getByText(/· answered/).parentElement!.textContent).toContain("Which color?Blue");
});

test("a question can be answered in the user's own words (BR-035, BR-036, TS-064)", () => {
  const exchangeId = send("Ask me");
  wait(1000);
  askQuestion(exchangeId, "r1", color);
  fireEvent.click(screen.getByRole("option", { name: /Something else/ }));
  const input = screen.getByLabelText<HTMLTextAreaElement>("Reply to the question below");
  expect(document.activeElement).toBe(input);

  fireEvent.change(input, { target: { value: "4000 2" } });
  for (const key of ["1", "ArrowDown", " ", "Escape"]) {
    press(key);
  }
  expect(givenAnswers()).toEqual([]);
  press("Enter");
  expect(givenAnswers()).toMatchObject([{ answers: ["4000 2"] }]);
  expect(promptsSent()).toEqual(["Ask me"]);
});

test("several questions are answered together, with exactly the selected options (TS-065)", () => {
  const exchangeId = send("Ask me");
  wait(1000);
  askQuestion(exchangeId, "r1", color, files);
  const card = screen.getByRole("region", { name: "Question from Claude" });
  expect(card.textContent).toContain("1 of 2");
  press("1");
  expect(card.textContent).toContain("2 of 2");
  press("Enter");
  expect(givenAnswers()).toEqual([]);

  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  expect(card.textContent).toContain("1 of 2");
  press("2");
  press(" ");
  press("ArrowDown");
  press("ArrowDown");
  press(" ");
  press("Enter");
  expect(givenAnswers()).toMatchObject([{ answers: ["Blue", "a.txt, c.txt"] }]);
});

test("typing when a question appears chooses nothing, and the text comes back (BR-036, TS-066)", () => {
  const exchangeId = send("Ask me");
  const input = document.querySelector("textarea")!;
  press("f");
  fireEvent.change(input, { target: { value: "fix test" } });
  askQuestion(exchangeId, "r1", color);
  wait(300);
  press("1");
  fireEvent.change(input, { target: { value: "fix test 1 and" } });
  wait(400);
  expect(input.value).toBe("fix test 1 and");
  expect(givenAnswers()).toEqual([]);

  wait(600);
  expect(input.value).toBe("");
  press("2");
  expect(givenAnswers()).toMatchObject([{ answers: ["Blue"] }]);
  receive({ type: MessageType.QuestionResolved, exchangeId, requestId: "r1", answers: ["Blue"] });
  expect(input.value).toBe("fix test 1 and");
  expect(promptsSent()).toEqual(["Ask me"]);
});

test("Esc dismisses a question without an answer (BR-035, TS-067)", () => {
  const exchangeId = send("Ask me");
  wait(1000);
  askQuestion(exchangeId, "r1", color);
  press("Escape");
  expect(givenAnswers()).toEqual([{ type: MessageType.QuestionAnswer, requestId: "r1" }]);
  receive({ type: MessageType.QuestionResolved, exchangeId, requestId: "r1" });
  receive({ type: MessageType.ReplyComplete, exchangeId });
  expect(screen.getByText(/· dismissed/)).toBeTruthy();
  expect(screen.getByText(/Stopped because you dismissed the question/)).toBeTruthy();
});

test("two waiting cards take turns with the keys (TS-068)", () => {
  const exchangeId = send("Do both");
  wait(1000);
  ask(exchangeId, "r1", "echo one");
  askQuestion(exchangeId, "r2", color);
  press("2");
  expect(givenAnswers()).toEqual([]);
  fireEvent.keyDown(document.querySelector("textarea")!, { key: "Enter", ctrlKey: true });
  expect(answers()).toMatchObject([{ requestId: "r1", approved: true }]);
  receive({ type: MessageType.ApprovalResolved, exchangeId, requestId: "r1", approved: true });
  press("2");
  expect(givenAnswers()).toEqual([]);
  wait(1000);
  press("2");
  expect(givenAnswers()).toMatchObject([{ requestId: "r2", answers: ["Blue"] }]);
});

test("a suggested prompt is only filled in, never sent by itself (BR-034, TS-069)", () => {
  const exchangeId = send("Fix login");
  receive({ type: MessageType.ReplyComplete, exchangeId });
  receive({ type: MessageType.Suggestion, exchangeId, text: "run the tests" });
  expect(screen.getByRole("option").textContent).toBe(">run the tests");
  press("Enter");
  const input = document.querySelector("textarea")!;
  expect(input.value).toBe("run the tests");
  expect(promptsSent()).toEqual(["Fix login"]);
  expect(screen.queryByRole("option")).toBeNull();

  send("run the tests again");
  expect(promptsSent()).toEqual(["Fix login", "run the tests again"]);
  expect(screen.queryByRole("option")).toBeNull();
});

function finishCommand(exchangeId: string, exitCode: number): void {
  const outcome = { kind: CommandOutcomeKind.Exited, exitCode } as const;
  receive({ type: MessageType.CommandEnded, exchangeId, commandId: exchangeId, outcome });
}

function startCommand(exchangeId: string, command: string, text: string): void {
  receive({ type: MessageType.InputStarted, exchangeId });
  receive({ type: MessageType.CommandStarted, exchangeId, commandId: exchangeId, command });
  receive({ type: MessageType.CommandOutput, exchangeId, commandId: exchangeId, text });
}

test("input that starts with ! goes to the shell, also while a question is open (BR-006, TS-010)", () => {
  const exchangeId = send("Ask me");
  wait(1000);
  askQuestion(exchangeId, "r1", color);
  const input = document.querySelector("textarea")!;
  fireEvent.change(input, { target: { value: "! echo hello" } });
  press("Enter");
  expect(FakeWebSocket.latest.sent.at(-1)).toMatchObject({ type: MessageType.RunCommand, command: "echo hello" });
  expect(givenAnswers()).toEqual([]);
});

test("an exclamation mark without a command does nothing (TS-014)", () => {
  send("!");
  expect(FakeWebSocket.latest.sent).toEqual([]);
  expect(screen.queryByRole("article")).toBeNull();
});

test("a typed command shows its output, exit code and that Claude gets it (BR-013, TS-010, TS-022, TS-030)", () => {
  const exchangeId = send("!npm test");
  startCommand(exchangeId, "npm test", "2 failed\r\n");
  const block = screen.getByRole("region", { name: "Command" });
  expect(block.textContent).toContain("$ npm testrunning2 failed");
  finishCommand(exchangeId, 3);
  expect(block.textContent).toContain("failed · exit code 3");
  expect(block.textContent).toContain("Claude gets this with your next prompt");
  expect(screen.getByRole("status").textContent).toBe("done");
  send("Fix this");
  expect(block.textContent).toContain("Shared with Claude");
});

test("a typed command can move to the background and still be stopped from its block (TS-021)", () => {
  const exchangeId = send("!npm run dev");
  startCommand(exchangeId, "npm run dev", "ready");
  const next = send("!pwd");
  expect(screen.getByText("queued")).toBeTruthy();
  fireEvent.keyDown(document.querySelector("textarea")!, { key: "b", ctrlKey: true });
  expect(FakeWebSocket.latest.sent.at(-1)).toEqual({ type: MessageType.MoveToBackground, exchangeId });

  receive({ type: MessageType.CommandInBackground, exchangeId });
  startCommand(next, "pwd", "C:\\demo");
  finishCommand(next, 0);
  receive({ type: MessageType.CommandOutput, exchangeId, commandId: exchangeId, text: "\nGET /" });
  const [, server] = screen.getAllByRole("region", { name: "Command" });
  expect(server!.textContent).toContain("running in the background");
  expect(server!.textContent).toContain("GET /");
  fireEvent.click(screen.getByRole("button", { name: "Stop" }));
  expect(FakeWebSocket.latest.sent.at(-1)).toEqual({ type: MessageType.Stop, exchangeId });
});

test("disconnects as soon as the page is left, so that everything stops (BR-009, TS-019)", () => {
  act(() => void window.dispatchEvent(new Event("pagehide")));
  expect(FakeWebSocket.latest.readyState).toBe(3);
});

function model(name: string, ...effortLevels: EffortLevel[]) {
  return { id: name.toLowerCase(), name, description: "", effortLevels };
}

const { Low, Medium, High, Max } = EffortLevel;
const modelA = model("A", Low, Medium, High, Max);
const modelB = model("B", Low, Medium, High);
const modelC = model("C");

function showSettings(current: ModelChoice, effort?: EffortLevel, more: Partial<SessionSettings> = {}, problem?: string): void {
  const agent = { models: [modelA, modelB, modelC], model: current, effort };
  const settings = { mode: ApprovalMode.AskFirst, remembered: { model: current.id, effort }, agent, ...more };
  receive({ type: MessageType.Settings, settings, problem });
}

function optionNames(list: string): (string | null)[] {
  const options = within(screen.getByRole("listbox", { name: list })).getAllByRole("option");
  return options.map((option) => option.querySelector(".menu-label")!.textContent);
}

test("the approval mode control shows the mode that is really active (BR-014, TS-039, TS-042)", () => {
  showSettings(modelA, High);
  fireEvent.click(screen.getByRole("button", { name: "Approval mode: Ask first" }));
  expect(optionNames("Approval mode")).toEqual(["Ask first", "Accept edits", "Plan", "Auto"]);
  press("ArrowDown");
  press("Enter");
  expect(FakeWebSocket.latest.sent).toEqual([{ type: MessageType.ChooseMode, mode: ApprovalMode.AcceptEdits }]);
  expect(screen.queryByRole("listbox", { name: "Approval mode" })).toBeNull();
  expect(screen.getByRole("button", { name: "Approval mode: Ask first" })).toBeTruthy();

  showSettings(modelA, High, {}, "The approval mode could not be changed.");
  expect(screen.getByRole("alert").textContent).toContain("could not be changed");
  showSettings(modelA, High, { mode: ApprovalMode.AcceptEdits });
  expect(screen.getByRole("button", { name: "Approval mode: Accept edits" })).toBeTruthy();
  expect(screen.queryByRole("alert")).toBeNull();
});

test("Auto can be chosen, but not while it is unavailable (TS-076, TS-080, TS-081)", () => {
  showSettings(modelA, High);
  fireEvent.click(screen.getByRole("button", { name: "Approval mode: Ask first" }));
  fireEvent.click(screen.getByRole("option", { name: /^Auto/ }));
  expect(FakeWebSocket.latest.sent).toEqual([{ type: MessageType.ChooseMode, mode: ApprovalMode.Auto }]);
  showSettings(modelA, High, { mode: ApprovalMode.Auto });
  expect(screen.getByRole("button", { name: "Approval mode: Auto" })).toBeTruthy();

  const autoUnavailable = "C does not support Auto.";
  const agent = { models: [modelA, modelC], model: modelC, autoUnavailable };
  showSettings(modelC, undefined, { agent }, `${autoUnavailable} The approval mode is Ask first again.`);
  expect(screen.getByRole("alert").textContent).toContain(autoUnavailable);
  fireEvent.click(screen.getByRole("button", { name: "Approval mode: Ask first" }));
  const option = screen.getByRole<HTMLButtonElement>("option", { name: /^Auto/ });
  expect(option.disabled).toBe(true);
  expect(option.textContent).toContain(autoUnavailable);
  press("ArrowUp");
  press("Enter");
  expect(FakeWebSocket.latest.sent).toHaveLength(1);
  expect(screen.getByRole("listbox", { name: "Approval mode" })).toBeTruthy();
});

test("offers only the effort levels that the model supports (BR-020, BR-021, TS-045)", () => {
  showSettings(modelA, Max);
  fireEvent.click(screen.getByRole("button", { name: "Model: A" }));
  fireEvent.click(screen.getByRole("option", { name: /B$/ }));
  expect(FakeWebSocket.latest.sent.at(-1)).toEqual({ type: MessageType.ChooseModel, model: "b" });

  showSettings(modelB, High);
  fireEvent.click(screen.getByRole("button", { name: "Effort: High effort" }));
  expect(optionNames("Effort")).toEqual(["Use Claude default", "Low", "Medium", "High"]);
  press("Escape");
  expect(screen.queryByRole("listbox", { name: "Effort" })).toBeNull();

  showSettings(modelC);
  const effort = screen.getByRole<HTMLButtonElement>("button", { name: "Effort: No effort levels" });
  expect(effort.disabled).toBe(true);
  expect(effort.title).toContain("C has no effort levels");
});

test("Use Claude default forgets the remembered choice (BR-023, TS-044)", () => {
  showSettings(modelB, High);
  fireEvent.click(screen.getByRole("button", { name: "Model: B" }));
  fireEvent.click(screen.getByRole("option", { name: /Use Claude default/ }));
  expect(FakeWebSocket.latest.sent).toEqual([{ type: MessageType.ChooseModel }]);
});

test("the keys of an open control reach neither Claude nor a question (BR-036)", () => {
  const exchangeId = send("Ask me");
  showSettings(modelA, High);
  wait(1000);
  askQuestion(exchangeId, "r1", color);
  fireEvent.click(screen.getByRole("button", { name: "Model: A" }));
  press("Escape");
  expect(givenAnswers()).toEqual([]);
  press("Escape");
  expect(givenAnswers()).toHaveLength(1);
});

test("a file that was changed without a card shows its change (TS-039)", () => {
  const exchangeId = send("Change red to blue");
  const action = { kind: ApprovalActionKind.FileEdit, path: "notes.txt", before: "red", after: "blue", everyOccurrence: false } as const;
  receive({ type: MessageType.FileChanged, exchangeId, action });
  const reply = screen.getByRole("article").textContent;
  expect(reply).toContain("notes.txt- red+ blue");
});

const listings = [
  { id: "s2", title: "Add tooltip", lastUsedAt: Date.now() - 3_600_000 },
  { id: "s1", title: "Fix login", lastUsedAt: Date.now() - 86_400_000 },
];

function showStart(sessions = listings): void {
  receive({ type: MessageType.SessionList, projectFolder: "C:\\demo", sessions });
}

test("the start screen offers a fresh session and the earlier ones (TS-001, TS-005)", () => {
  showStart();
  expect(screen.getByText("C:\\demo")).toBeTruthy();
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(optionNames("Earlier sessions")).toEqual(["Add tooltip", "Fix login"]);
  expect(screen.getAllByRole("option")[1].textContent).toContain("Last used yesterday");
  press("Enter");
  press("ArrowDown");
  press("ArrowDown");
  press("Enter");
  expect(FakeWebSocket.latest.sent).toEqual([
    { type: MessageType.OpenSession },
    { type: MessageType.OpenSession, sessionId: "s1" },
  ]);

  showStart([]);
  expect(screen.getByText("There are no earlier sessions in this project.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Start a fresh session" })).toBeTruthy();
});

test("an earlier session shows what happened in it, newest first (TS-002)", () => {
  showStart();
  const e2 = { exchangeId: "e2", commandId: "e2" };
  const history = [
    {
      id: "e1",
      input: "Remember the number 42",
      startedAt: 0,
      finishedAt: 2000,
      messages: [
        { type: MessageType.ReplyChunk, exchangeId: "e1", text: "\n\nNoted." } as const,
        { type: MessageType.ReplyComplete, exchangeId: "e1" } as const,
      ],
    },
    {
      id: "e2",
      input: "!echo hello",
      startedAt: 3000,
      finishedAt: 3000,
      messages: [
        { type: MessageType.CommandStarted, ...e2, command: "echo hello" } as const,
        { type: MessageType.CommandOutput, ...e2, text: "hello" } as const,
        { type: MessageType.CommandEnded, ...e2, outcome: { kind: CommandOutcomeKind.Ended } } as const,
      ],
    },
  ];
  receive({ type: MessageType.SessionOpened, title: "Fix login", history });
  const [newest, older] = screen.getAllByRole("article");
  expect(newest.textContent).toContain("echo hello");
  expect(newest.textContent).toContain("ended");
  expect(older.textContent).toContain("Noted.");
  expect(screen.getByTitle("Fix login")).toBeTruthy();
  expect(screen.getByRole("status").textContent).toBe("done");
  expect(document.activeElement).toBe(screen.getByLabelText("Message"));
  expect(screen.queryByRole("option")).toBeNull();
});

test("says when a session cannot be read (TS-006)", () => {
  receive({ type: MessageType.SessionUnreadable, message: "This session cannot be read." });
  showStart();
  expect(screen.getByRole("alert").textContent).toBe("This session cannot be read.");
  receive({ type: MessageType.SessionOpened, history: [] });
  showStart();
  expect(screen.queryByRole("alert")).toBeNull();
});

test("a busy session is only left after confirmation (BR-003, TS-004)", () => {
  const exchangeId = send("Run: echo hi");
  ask(exchangeId, "r1", "echo hi");
  fireEvent.click(screen.getByRole("button", { name: "New session" }));
  press("Escape");
  expect(answers()).toEqual([]);
  fireEvent.click(screen.getByRole("button", { name: "Stay" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(FakeWebSocket.latest.sent).toHaveLength(1);

  fireEvent.click(screen.getByRole("button", { name: "New session" }));
  fireEvent.click(screen.getByRole("button", { name: "Stop everything and leave" }));
  expect(FakeWebSocket.latest.sent.at(-1)).toEqual({ type: MessageType.LeaveSession });
});

test("a quiet session is left at once (TS-051)", () => {
  receive({ type: MessageType.ReplyComplete, exchangeId: send("hi") });
  fireEvent.click(screen.getByRole("button", { name: "New session" }));
  expect(FakeWebSocket.latest.sent.at(-1)).toEqual({ type: MessageType.LeaveSession });
  showStart();
  expect(screen.queryByRole("article")).toBeNull();
  expect(screen.queryByRole("status")).toBeNull();
});

test("the browser warns before closing the page, but only while something is going on (BR-003, TS-019)", () => {
  const isWarned = () => !fireEvent(window, new Event("beforeunload", { cancelable: true }));
  expect(isWarned()).toBe(false);
  const exchangeId = send("!npm run dev");
  expect(isWarned()).toBe(true);
  receive({ type: MessageType.CommandStarted, exchangeId, commandId: "c1", command: "npm run dev" });
  receive({ type: MessageType.CommandInBackground, exchangeId });
  expect(isWarned()).toBe(true);
  receive({ type: MessageType.CommandEnded, exchangeId, commandId: "c1", outcome: { kind: CommandOutcomeKind.Stopped } });
  expect(isWarned()).toBe(false);
});

test("an empty session shows only the input (TS-005)", () => {
  expect(screen.getByLabelText("Message")).toBeTruthy();
  expect(screen.queryByRole("option")).toBeNull();
});
