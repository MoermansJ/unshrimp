import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { handleConnection } from "./websocket-controller.ts";
import { ApprovalMode } from "../../../domain/settings/approval-mode.ts";
import { EffortLevel } from "../../../domain/settings/effort-level.ts";
import { MessageType } from "../../../domain/message/message-type.ts";
import type { ConversationPort } from "../../../usecase/port/inbound/conversation-port/conversation-port.ts";
import type { PagePort } from "../../../usecase/port/outbound/page-port/page-port.ts";

function connect(hasSession = true) {
  const sent: unknown[] = [];
  const calls: unknown[][] = [];
  const socket = Object.assign(new EventEmitter(), {
    send: (raw: string) => sent.push(JSON.parse(raw)),
  });
  let page: PagePort | undefined;
  handleConnection(socket as unknown as Parameters<typeof handleConnection>[0], (openedPage) => {
    page = openedPage;
    const conversation: ConversationPort = {
      handlePrompt: (...args) => void calls.push(["prompt", ...args]),
      answerQuestion: (...args) => void calls.push(["question", ...args]),
      runCommand: (...args) => void calls.push(["command", ...args]),
      moveToBackground: (...args) => void calls.push(["background", ...args]),
      chooseMode: async (...args) => void calls.push(["mode", ...args]),
      chooseModel: async (...args) => void calls.push(["model", ...args]),
      chooseEffort: async (...args) => void calls.push(["effort", ...args]),
      takeBack: async (...args) => void calls.push(["take back", ...args]),
      stop: (...args) => void calls.push(["stop", ...args]),
      answerApproval: (...args) => void calls.push(["answer", ...args]),
      close: () => assert.fail("the session closes it"),
    };
    return {
      conversation: hasSession ? conversation : undefined,
      showList: async () => void sent.push("list"),
      open: async (...args) => void calls.push(["open", ...args]),
      leave: async () => void calls.push(["leave"]),
      close: () => void calls.push(["close"]),
    };
  }, () => ({
    show: async (...args) => void calls.push(["show stages", ...args]),
    hide: () => void calls.push(["hide stages"]),
    openStep: async (...args) => void calls.push(["open step", ...args]),
    openDiff: async (...args) => void calls.push(["open diff", ...args]),
  }));
  assert.deepEqual(sent.splice(0), ["list"]);
  return { socket, sent, calls, page: page! };
}

test("passes a prompt on to the conversation", () => {
  const { socket, calls } = connect();
  socket.emit("message", JSON.stringify({ type: MessageType.Prompt, exchangeId: "e1", text: "hi" }));
  assert.deepEqual(calls, [["prompt", "e1", "hi"]]);
});

test("passes an approval answer on to the conversation", () => {
  const { socket, calls } = connect();
  socket.emit("message", JSON.stringify({ type: MessageType.ApprovalAnswer, requestId: "r1", approved: false }));
  assert.deepEqual(calls, [["answer", "r1", false]]);
});

test("passes a stop and a take back on to the conversation", () => {
  const { socket, calls } = connect();
  for (const type of [MessageType.Stop, MessageType.TakeBack]) {
    socket.emit("message", JSON.stringify({ type, exchangeId: "e1" }));
  }
  assert.deepEqual(calls, [["stop", "e1"], ["take back", "e1"]]);
});

test("sends what the conversation says to the page", () => {
  const { sent, page } = connect();
  page.send({ type: MessageType.ReplyChunk, exchangeId: "e1", text: "Paris" });
  assert.deepEqual(sent, [{ type: MessageType.ReplyChunk, exchangeId: "e1", text: "Paris" }]);
});

test("closes the conversation when the connection is lost (BR-009)", () => {
  const { socket, calls } = connect();
  socket.emit("close");
  assert.deepEqual(calls, [["close"], ["hide stages"]]);
});

test("opens a separate conversation for every page", () => {
  const first = connect();
  const second = connect();
  first.socket.emit("close");
  assert.deepEqual(second.calls, []);
});

test("answers a malformed message with an error, without calling the conversation", () => {
  const { socket, sent, calls } = connect();
  socket.emit("message", "not json");
  assert.deepEqual(calls, []);
  assert.deepEqual(sent, [{ type: MessageType.Error, exchangeId: "", message: "message is not valid JSON" }]);
});

test("passes the answers to a question on to the conversation", () => {
  const { socket, calls } = connect();
  socket.emit("message", JSON.stringify({ type: MessageType.QuestionAnswer, requestId: "r1", answers: ["Blue"] }));
  socket.emit("message", JSON.stringify({ type: MessageType.QuestionAnswer, requestId: "r2" }));
  assert.deepEqual(calls, [["question", "r1", ["Blue"]], ["question", "r2", undefined]]);
});

test("passes a typed command on to the shell, never to Claude (BR-006)", () => {
  const { socket, calls } = connect();
  socket.emit("message", JSON.stringify({ type: MessageType.RunCommand, exchangeId: "e1", command: "npm run dev" }));
  socket.emit("message", JSON.stringify({ type: MessageType.MoveToBackground, exchangeId: "e1" }));
  assert.deepEqual(calls, [["command", "e1", "npm run dev"], ["background", "e1"]]);
});

test("passes a chosen mode, model and effort on to the conversation", () => {
  const { socket, calls } = connect();
  for (const choice of [
    { type: MessageType.ChooseMode, mode: ApprovalMode.Plan },
    { type: MessageType.ChooseModel, model: "opus" },
    { type: MessageType.ChooseModel },
    { type: MessageType.ChooseEffort, effort: EffortLevel.High },
  ]) {
    socket.emit("message", JSON.stringify(choice));
  }
  assert.deepEqual(calls, [["mode", "plan"], ["model", "opus"], ["model", undefined], ["effort", "high"]]);
});

test("opens and leaves sessions, and accepts no input without one", () => {
  const { socket, sent, calls } = connect(false);
  for (const message of [
    { type: MessageType.OpenSession, sessionId: "s1" },
    { type: MessageType.OpenSession },
    { type: MessageType.LeaveSession },
    { type: MessageType.RunCommand, exchangeId: "e1", command: "dir" },
  ]) {
    socket.emit("message", JSON.stringify(message));
  }
  assert.deepEqual(calls, [["open", "s1"], ["open", undefined], ["leave"]]);
  assert.deepEqual(sent, [{ type: MessageType.Error, exchangeId: "", message: "no session is open" }]);
});

test("a request about stages goes to the stages and never to the conversation (BR-005)", () => {
  const { socket, sent, calls } = connect();
  const place = { feature: "checkout", stageId: "checkout-1" };
  const messages = [
    { type: MessageType.ShowStages, feature: "checkout" },
    { type: MessageType.OpenStep, ...place, stepId: "t1" },
    { type: MessageType.OpenStageDiff, ...place },
    { type: MessageType.HideStages },
  ];
  messages.forEach((message) => socket.emit("message", JSON.stringify(message)));
  assert.deepEqual(calls, [
    ["show stages", "checkout", undefined],
    ["open step", "checkout", "checkout-1", "t1"],
    ["open diff", "checkout", "checkout-1"],
    ["hide stages"],
  ]);
  assert.deepEqual(sent, []);
});
