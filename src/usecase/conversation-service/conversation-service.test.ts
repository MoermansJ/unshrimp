import { test } from "node:test";
import assert from "node:assert/strict";
import { setImmediate as nextTurn } from "node:timers/promises";
import { ConversationService } from "./conversation-service.ts";
import { ApprovalActionKind } from "../../domain/approval/approval-action-kind.ts";
import type { ApprovalAction } from "../../domain/approval/approval-action.ts";
import { CommandOutcomeKind } from "../../domain/command/command-outcome-kind.ts";
import type { ApprovalRequestMessage } from "../../domain/message/approval-request-message.ts";
import { MessageType } from "../../domain/message/message-type.ts";
import type { ServerMessage } from "../../domain/message/server-message.ts";
import type { Question } from "../../domain/question/question.ts";
import type { ShellListener } from "../port/outbound/shell-port/shell-listener.ts";
import type { ShellSession } from "../port/outbound/shell-port/shell-session.ts";
import type { AgentSession } from "../port/outbound/agent-port/agent-session.ts";
import type { AgentListener } from "../port/outbound/agent-port/agent-listener.ts";
import { AgentEventKind } from "../port/outbound/agent-event/agent-event-kind.ts";

function command(text: string): ApprovalAction {
  return { kind: ApprovalActionKind.Command, command: text };
}

async function open() {
  const sent: ServerMessage[] = [];
  const calls: string[][] = [];
  const canTakeBack = { value: true };
  const shell = new Map<string, ShellListener>();
  let claude!: AgentListener;
  const service = new ConversationService(
    {
      open: (listener) => {
        claude = listener;
        return {
          send: (...args) => void calls.push(["send", ...args]),
          takeBack: async (id) => (calls.push(["take back", id]), canTakeBack.value),
          stop: async (id) => void calls.push(["stop", id]),
          setMode: async () => {},
          setModel: async () => {},
          setEffort: async () => {},
          readSettings: () => Promise.reject(new Error("not needed here")),
          share: ({ command, output, outcome }) => void calls.push(["share", command, output, outcome?.kind ?? "running"]),
          close: () => void calls.push(["close"]),
        };
      },
    },
    {
      open: () => ({
        run: (command, listener) => {
          calls.push(["run", command]);
          shell.set(command, listener);
          return {
            stop: () => listener.onEnd({ kind: CommandOutcomeKind.Stopped }),
            moveToBackground: () => void calls.push(["background", command]),
          };
        },
        close: () => void calls.push(["close shell"]),
      }),
    },
    { load: () => ({}), save: () => {} },
    { send: (message) => sent.push(message) },
  );
  await nextTurn();
  sent.length = 0;
  return {
    service,
    sent,
    calls,
    canTakeBack,
    say: (text: string) => claude.onEvent({ kind: AgentEventKind.Chunk, text }),
    startPrompt: (promptId: string) => claude.onEvent({ kind: AgentEventKind.PromptStarted, promptId }),
    endTurn: (failure?: string) => claude.onEvent({ kind: AgentEventKind.TurnEnded, failure }),
    claude,
    print: (command: string, text: string) => shell.get(command)!.onOutput(text),
    exit: (command: string, exitCode = 0) => shell.get(command)!.onEnd({ kind: CommandOutcomeKind.Exited, exitCode }),
    requests: () =>
      sent.filter((message): message is ApprovalRequestMessage => message.type === MessageType.ApprovalRequest),
    outline: () => sent.map((message) => `${message.type} ${"exchangeId" in message ? message.exchangeId : ""}`),
  };
}

test("passes a prompt to Claude and streams the reply until it is complete", async () => {
  const { service, sent, calls, say, startPrompt, endTurn } = await open();
  service.handlePrompt("e1", "What's the capital of France?");
  startPrompt("e1");
  say("Paris");
  endTurn();
  assert.deepEqual(calls, [["send", "e1", "What's the capital of France?"]]);
  assert.deepEqual(sent, [
    { type: MessageType.InputStarted, exchangeId: "e1" },
    { type: MessageType.ReplyChunk, exchangeId: "e1", text: "Paris" },
    { type: MessageType.ReplyComplete, exchangeId: "e1" },
  ]);
});

test("Claude picks up a queued prompt during its work (BR-018, TS-032)", async () => {
  const { service, outline, say, startPrompt, endTurn } = await open();
  service.handlePrompt("e1", "Summarize ten files");
  service.handlePrompt("e2", "Write the summary in Dutch");
  say("Reading.");
  assert.deepEqual(outline(), ["input_started e1", "reply_chunk e1"]);
  startPrompt("e2");
  say("Samenvatting");
  endTurn();
  assert.deepEqual(outline().slice(2), ["reply_complete e1", "input_started e2", "reply_chunk e2", "reply_complete e2"]);
});

test("a queued prompt that was not picked up gets its turn next", async () => {
  const { service, outline, startPrompt, endTurn } = await open();
  service.handlePrompt("e1", "one");
  service.handlePrompt("e2", "two");
  endTurn();
  startPrompt("e2");
  endTurn();
  assert.deepEqual(outline(), ["input_started e1", "reply_complete e1", "input_started e2", "reply_complete e2"]);
});

test("a queued prompt can be taken back (BR-018, TS-034)", async () => {
  const { service, outline, endTurn } = await open();
  service.handlePrompt("e1", "one");
  service.handlePrompt("e2", "Delete the logs");
  await service.takeBack("e2");
  endTurn();
  assert.deepEqual(outline(), ["input_started e1", "input_taken_back e2", "reply_complete e1"]);
});

test("a prompt that Claude already has cannot be taken back", async () => {
  const { service, outline, calls, canTakeBack } = await open();
  service.handlePrompt("e1", "one");
  service.handlePrompt("e2", "two");
  canTakeBack.value = false;
  await service.takeBack("e1");
  await service.takeBack("e2");
  await service.takeBack("e9");
  assert.deepEqual(calls.filter(([name]) => name === "take back"), [["take back", "e2"]]);
  assert.deepEqual(outline(), ["input_started e1"]);
});

test("stopping keeps the reply so far, declines the card and moves on to the queue (BR-019, TS-035)", async () => {
  const { service, outline, calls, claude, say, endTurn } = await open();
  service.handlePrompt("e1", "Run ping");
  service.handlePrompt("e2", "What is 2+2?");
  say("Running it.");
  const answer = claude.requestApproval(command("ping -t localhost"));
  service.stop("e1");
  assert.equal(await answer, false);
  say("Too late.");
  assert.equal(await claude.requestApproval(command("another")), false);
  endTurn("interrupted");
  assert.deepEqual(calls.at(-1), ["stop", "e1"]);
  assert.deepEqual(outline(), [
    "input_started e1",
    "reply_chunk e1",
    "approval_request e1",
    "approval_resolved e1",
    "reply_stopped e1",
    "input_started e2",
  ]);
});

test("a late stop does not hit the next prompt", async () => {
  const { service, calls, endTurn } = await open();
  service.handlePrompt("e1", "one");
  service.handlePrompt("e2", "two");
  endTurn();
  service.stop("e1");
  assert.equal(calls.some(([name]) => name === "stop"), false);
});

test("shows Claude's commands with their output, also when they end because of a stop (TS-035)", async () => {
  const { service, sent, claude, endTurn } = await open();
  const stopped = { kind: CommandOutcomeKind.Stopped } as const;
  service.handlePrompt("e1", "Run ping");
  claude.onEvent({ kind: AgentEventKind.CommandStarted, commandId: "c1", command: "ping -t localhost" });
  claude.onEvent({ kind: AgentEventKind.CommandOutput, commandId: "c1", text: "Reply" });
  service.stop("e1");
  claude.onEvent({ kind: AgentEventKind.CommandEnded, commandId: "c1", outcome: stopped });
  endTurn();
  assert.deepEqual(sent.slice(1, 4), [
    { type: MessageType.CommandStarted, exchangeId: "e1", commandId: "c1", command: "ping -t localhost" },
    { type: MessageType.CommandOutput, exchangeId: "e1", commandId: "c1", text: "Reply" },
    { type: MessageType.CommandEnded, exchangeId: "e1", commandId: "c1", outcome: stopped },
  ]);
});

test("shows an action that was blocked without asking, and still finishes the reply (TS-027)", async () => {
  const { service, sent, claude, endTurn } = await open();
  service.handlePrompt("e1", "Run git push");
  claude.onEvent({ kind: AgentEventKind.ToolDenied, message: "blocked" });
  endTurn();
  assert.deepEqual(sent.slice(1), [
    { type: MessageType.ToolDenied, exchangeId: "e1", message: "blocked" },
    { type: MessageType.ReplyComplete, exchangeId: "e1" },
  ]);
});

test("an action waits for its approval (BR-010, TS-023)", async () => {
  const { service, sent, claude, requests } = await open();
  service.handlePrompt("e1", "Run: echo hi > hi.txt");
  let isSettled = false;
  const answer = claude.requestApproval(command("echo hi > hi.txt")).finally(() => (isSettled = true));
  await nextTurn();
  assert.equal(isSettled, false);
  const { requestId, action } = requests()[0]!;
  assert.deepEqual(action, command("echo hi > hi.txt"));
  service.answerApproval(requestId, true);
  assert.equal(await answer, true);
  assert.deepEqual(sent.at(-1), { type: MessageType.ApprovalResolved, exchangeId: "e1", requestId, approved: true });
});

test("asks again for the next action, and an old approval does not count (BR-012, TS-025)", async () => {
  const { service, sent, claude, requests } = await open();
  service.handlePrompt("e1", "Create a.txt, then b.txt");
  const first = claude.requestApproval(command("echo > a.txt"));
  service.answerApproval(requests()[0]!.requestId, true);
  await first;
  let isSettled = false;
  void claude.requestApproval(command("echo > b.txt")).then(() => (isSettled = true));
  service.answerApproval(requests()[0]!.requestId, true);
  await nextTurn();
  assert.equal(isSettled, false);
  assert.equal(sent.at(-1)?.type, MessageType.Error);
});

test("a decline ends the turn: no more text, no more requests (BR-019, TS-029)", async () => {
  const { service, outline, claude, requests, say, endTurn } = await open();
  service.handlePrompt("e1", "Run one and two");
  const answers = Promise.all([claude.requestApproval(command("one")), claude.requestApproval(command("two"))]);
  service.answerApproval(requests()[1]!.requestId, false);
  assert.deepEqual(await answers, [false, false]);
  say("I'll try another way.");
  assert.equal(await claude.requestApproval(command("three")), false);
  endTurn("interrupted");
  assert.deepEqual(outline().slice(3), ["approval_resolved e1", "approval_resolved e1", "reply_complete e1"]);

  service.handlePrompt("e2", "Use the name hello.txt instead");
  void claude.requestApproval(command("echo > hello.txt"));
  assert.equal(requests().at(-1)?.exchangeId, "e2");
});

test("a prompt sent while a request waits is not an answer (BR-018, TS-036)", async () => {
  const { service, outline, claude } = await open();
  service.handlePrompt("e1", "Run: echo hi > hi.txt");
  let isSettled = false;
  void claude.requestApproval(command("echo hi > hi.txt")).then(() => (isSettled = true));
  service.handlePrompt("e2", "yes");
  await nextTurn();
  assert.equal(isSettled, false);
  assert.deepEqual(outline(), ["input_started e1", "approval_request e1"]);
});

test("closing declines what is waiting, ends Claude and sends nothing more (BR-009, TS-020)", async () => {
  const { service, outline, calls, claude, say } = await open();
  service.handlePrompt("e1", "Run: echo hi > hi.txt");
  const answer = claude.requestApproval(command("echo hi > hi.txt"));
  service.close();
  assert.equal(await answer, false);
  assert.equal(await claude.requestApproval(command("again")), false);
  say("Still going.");
  assert.deepEqual(calls.at(-1), ["close"]);
  assert.deepEqual(outline(), ["input_started e1", "approval_request e1"]);
});

test("a request that arrives after its reply has ended is declined without asking (BR-010)", async () => {
  const { service, claude, requests, endTurn } = await open();
  service.handlePrompt("e1", "hi");
  endTurn();
  assert.equal(await claude.requestApproval(command("too late")), false);
  assert.equal(requests().length, 0);
});

test("a failure is shown as an error and the next prompt still works", async () => {
  const { service, sent, endTurn } = await open();
  service.handlePrompt("e1", "fail");
  endTurn("Not logged in");
  service.handlePrompt("e2", "hi");
  endTurn();
  assert.deepEqual(sent.slice(1), [
    { type: MessageType.Error, exchangeId: "e1", message: "Not logged in" },
    { type: MessageType.InputStarted, exchangeId: "e2" },
    { type: MessageType.ReplyComplete, exchangeId: "e2" },
  ]);
});

const colors: Question = {
  text: "Which color?",
  topic: "Color",
  options: [{ label: "Blue", description: "Calm" }],
  allowsSeveral: false,
};

test("a question waits for the user's answer, and queued input is none (BR-035, TS-038)", async () => {
  const { service, sent, claude } = await open();
  service.handlePrompt("e1", "Ask me");
  let answers: string[] | undefined;
  void claude.askUser([colors]).then((given) => (answers = given));
  const request = sent.at(-1);
  assert.ok(request?.type === MessageType.QuestionRequest);
  assert.deepEqual(request.questions, [colors]);
  service.handlePrompt("e2", "Blue");
  service.answerApproval(request.requestId, true);
  await nextTurn();
  assert.equal(answers, undefined);
  service.answerQuestion(request.requestId, ["Blue"]);
  await nextTurn();
  assert.deepEqual(answers, ["Blue"]);
  assert.deepEqual(sent.at(-1), {
    type: MessageType.QuestionResolved,
    exchangeId: "e1",
    requestId: request.requestId,
    answers: ["Blue"],
  });
});

test("dismissing a question ends the turn and moves on to the queue (TS-067)", async () => {
  const { service, sent, outline, claude, say, endTurn } = await open();
  service.handlePrompt("e1", "Ask me");
  service.handlePrompt("e2", "list the files");
  const answers = claude.askUser([colors]);
  const request = sent.at(-1);
  assert.ok(request?.type === MessageType.QuestionRequest);
  service.answerQuestion(request.requestId, undefined);
  assert.equal(await answers, undefined);
  say("I'll pick one.");
  endTurn("interrupted");
  assert.deepEqual(outline().slice(2), ["question_resolved e1", "reply_complete e1", "input_started e2"]);
});

test("closing the page leaves a question without an answer (TS-067)", async () => {
  const { service, claude } = await open();
  service.handlePrompt("e1", "Ask me");
  const answers = claude.askUser([colors]);
  service.close();
  assert.equal(await answers, undefined);
});

test("shows a suggestion only after a reply that was finished, with nothing queued (TS-069)", async () => {
  const { service, sent, claude, endTurn } = await open();
  const suggest = () => claude.onEvent({ kind: AgentEventKind.Suggestion, text: "run the tests" });
  const suggestions = () => sent.filter(({ type }) => type === MessageType.Suggestion);
  service.handlePrompt("e1", "one");
  suggest();
  service.stop("e1");
  endTurn();
  suggest();
  service.handlePrompt("e2", "two");
  endTurn("It broke");
  suggest();
  service.handlePrompt("e3", "three");
  service.handlePrompt("e4", "four");
  endTurn();
  suggest();
  assert.deepEqual(suggestions(), []);
  endTurn();
  suggest();
  assert.deepEqual(suggestions(), [{ type: MessageType.Suggestion, exchangeId: "e4", text: "run the tests" }]);
});

test("a typed command runs without approval and is shared once it has ended (BR-007, BR-013, TS-010)", async () => {
  const { service, sent, calls, print, exit } = await open();
  service.runCommand("e1", "echo hello");
  print("echo hello", "hello");
  exit("echo hello");
  assert.deepEqual(sent, [
    { type: MessageType.InputStarted, exchangeId: "e1" },
    { type: MessageType.CommandStarted, exchangeId: "e1", commandId: "e1", command: "echo hello" },
    { type: MessageType.CommandOutput, exchangeId: "e1", commandId: "e1", text: "hello" },
    {
      type: MessageType.CommandEnded,
      exchangeId: "e1",
      commandId: "e1",
      outcome: { kind: CommandOutcomeKind.Exited, exitCode: 0 },
    },
  ]);
  assert.deepEqual(calls, [["run", "echo hello"], ["share", "echo hello", "hello", CommandOutcomeKind.Exited]]);
});

test("typed commands run one at a time, in order (BR-008, TS-015)", async () => {
  const { service, calls, exit } = await open();
  for (const command of ["sleep", "one", "two"]) {
    service.runCommand(command, command);
  }
  const started = () => calls.filter(([name]) => name === "run").map(([, command]) => command);
  assert.deepEqual(started(), ["sleep"]);
  exit("sleep");
  assert.deepEqual(started(), ["sleep", "one"]);
  exit("one");
  assert.deepEqual(started(), ["sleep", "one", "two"]);
});

test("prompts and typed commands are handled in the order they were sent (BR-018, TS-016, TS-033)", async () => {
  const { service, calls, endTurn, startPrompt, exit } = await open();
  service.handlePrompt("e1", "Tell me a story");
  service.runCommand("e2", "echo done");
  service.handlePrompt("e3", "What did it print?");
  const order = () => calls.filter(([name]) => name !== "share").map(([name]) => name);
  assert.deepEqual(order(), ["send"]);
  endTurn();
  assert.deepEqual(order(), ["send", "run"]);
  exit("echo done");
  assert.deepEqual(order(), ["send", "run", "send"]);
  startPrompt("e3");
  assert.deepEqual(calls.at(-1), ["send", "e3", "What did it print?"]);
});

test("a prompt that waits for a typed command can be taken back (TS-034)", async () => {
  const { service, outline, calls, exit } = await open();
  service.runCommand("e1", "sleep");
  service.handlePrompt("e2", "Delete the logs");
  await service.takeBack("e2");
  exit("sleep");
  assert.equal(outline().includes("input_taken_back e2"), true);
  assert.equal(calls.some(([name]) => name === "send"), false);
});

test("a typed command can be stopped, and the queue moves on (TS-017)", async () => {
  const { service, sent, calls } = await open();
  service.runCommand("e1", "ping");
  service.runCommand("e2", "echo next");
  service.stop("e1");
  assert.equal(sent.some((message) => message.type === MessageType.CommandEnded && message.exchangeId === "e1"), true);
  assert.deepEqual(calls.at(-1), ["run", "echo next"]);
});

test("a command in the background makes way, and each prompt brings its new output (BR-008, BR-013, TS-021)", async () => {
  const { service, outline, calls, print, exit, endTurn } = await open();
  const shared = () => calls.filter(([name]) => name === "share").map(([, , output, state]) => [output, state]);
  service.runCommand("e1", "npm run dev");
  service.handlePrompt("e2", "Is it running?");
  print("npm run dev", "ready");
  service.moveToBackground("e1");
  assert.equal(outline().includes("command_in_background e1"), true);
  assert.deepEqual(shared(), [["ready", "running"]]);
  print("npm run dev", "GET /");
  endTurn();
  assert.deepEqual(shared().length, 1);
  service.handlePrompt("e3", "And now?");
  endTurn();
  assert.deepEqual(shared().at(-1), ["GET /", "running"]);
  service.stop("e1");
  service.handlePrompt("e4", "And now?");
  endTurn();
  service.handlePrompt("e5", "And now?");
  assert.deepEqual(shared().slice(2), [["", CommandOutcomeKind.Stopped]]);
  assert.throws(() => exit("unknown"));
});

test("closing stops the shell and drops what was queued (BR-009, TS-004, TS-019)", async () => {
  const { service, calls, exit } = await open();
  service.runCommand("e1", "ping");
  service.handlePrompt("e2", "What is this?");
  service.close();
  exit("ping");
  assert.equal(calls.some(([name]) => name === "close shell"), true);
  assert.equal(calls.some(([name]) => name === "send"), false);
});

test("a prompt waits until the remembered model is in use (BR-021)", async () => {
  const calls: string[] = [];
  let finishSettings!: () => void;
  const settings = new Promise<never>((_, reject) => (finishSettings = () => reject(new Error("no settings"))));
  const service = new ConversationService(
    { open: () => ({ readSettings: () => settings, send: (id: string) => void calls.push(id) }) as unknown as AgentSession },
    { open: () => ({ run: (command: string) => void calls.push(command) }) as unknown as ShellSession },
    { load: () => ({}), save: () => {} },
    { send: () => {} },
  );
  service.handlePrompt("e1", "hi");
  await nextTurn();
  assert.deepEqual(calls, []);
  finishSettings();
  await nextTurn();
  assert.deepEqual(calls, ["e1"]);
});
