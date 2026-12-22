import { test } from "node:test";
import assert from "node:assert/strict";
import { setImmediate as nextTurn } from "node:timers/promises";
import { ConversationService } from "./conversation-service.ts";
import { ApprovalActionKind } from "../../domain/approval/approval-action-kind.ts";
import type { ApprovalAction } from "../../domain/approval/approval-action.ts";
import type { ApprovalRequestMessage } from "../../domain/message/approval-request-message.ts";
import { MessageType } from "../../domain/message/message-type.ts";
import type { ServerMessage } from "../../domain/message/server-message.ts";
import type { AgentPort } from "../port/outbound/agent-port/agent-port.ts";
import type { AgentEvent } from "../port/outbound/agent-event/agent-event.ts";
import { AgentEventKind } from "../port/outbound/agent-event/agent-event-kind.ts";

const complete: AgentEvent = { kind: AgentEventKind.Complete };

function chunk(text: string): AgentEvent {
  return { kind: AgentEventKind.Chunk, text };
}

function command(text: string): ApprovalAction {
  return { kind: ApprovalActionKind.Command, command: text };
}

function start(sendPrompt: AgentPort["sendPrompt"]) {
  const sent: ServerMessage[] = [];
  const service = new ConversationService({ sendPrompt }, { send: (message) => sent.push(message) });
  const requests = () =>
    sent.filter((message): message is ApprovalRequestMessage => message.type === MessageType.ApprovalRequest);
  const types = () => sent.map((message) => message.type);
  return { service, sent, requests, types };
}

function startWithEvents(events: AgentEvent[]) {
  return start(async function* () {
    yield* events;
  });
}

test("streams reply chunks then a completion for a plain reply", async () => {
  const { service, sent } = startWithEvents([chunk("Paris"), chunk(" is the capital."), complete]);
  await service.handlePrompt("e1", "What's the capital of France?");
  assert.deepEqual(sent, [
    { type: MessageType.ReplyChunk, exchangeId: "e1", text: "Paris" },
    { type: MessageType.ReplyChunk, exchangeId: "e1", text: " is the capital." },
    { type: MessageType.ReplyComplete, exchangeId: "e1" },
  ]);
});

test("shows an action that was blocked without asking, and still finishes the reply (TS-027)", async () => {
  const { service, sent } = startWithEvents([{ kind: AgentEventKind.ToolDenied, message: "blocked" }, complete]);
  await service.handlePrompt("e1", "Run git push");
  assert.deepEqual(sent, [
    { type: MessageType.ToolDenied, exchangeId: "e1", message: "blocked" },
    { type: MessageType.ReplyComplete, exchangeId: "e1" },
  ]);
});

test("runs an action only after its approval (BR-010, TS-023)", async () => {
  const ran: string[] = [];
  const { service, sent, requests, types } = start(async function* (_text, requestApproval) {
    if (await requestApproval(command("echo hi > hi.txt"))) {
      ran.push("echo hi > hi.txt");
    }
    yield chunk("Done.");
    yield complete;
  });

  const reply = service.handlePrompt("e1", "Run: echo hi > hi.txt");
  await nextTurn();
  assert.deepEqual(requests()[0]?.action, command("echo hi > hi.txt"));
  assert.deepEqual(ran, []);

  const requestId = requests()[0]!.requestId;
  service.answerApproval(requestId, true);
  await reply;
  assert.deepEqual(ran, ["echo hi > hi.txt"]);
  assert.deepEqual(sent[1], { type: MessageType.ApprovalResolved, exchangeId: "e1", requestId, approved: true });
  assert.deepEqual(types().slice(2), [MessageType.ReplyChunk, MessageType.ReplyComplete]);
});

test("asks again for the next action, and an old approval does not count (BR-012, TS-025)", async () => {
  const ran: string[] = [];
  const { service, requests, types } = start(async function* (_text, requestApproval) {
    for (const file of ["a.txt", "b.txt"]) {
      if (await requestApproval(command(`echo > ${file}`))) {
        ran.push(file);
      }
    }
    yield complete;
  });

  const reply = service.handlePrompt("e1", "Create a.txt, then b.txt");
  await nextTurn();
  const first = requests()[0]!.requestId;
  service.answerApproval(first, true);
  await nextTurn();
  service.answerApproval(first, true);
  await nextTurn();
  assert.deepEqual(ran, ["a.txt"]);
  assert.equal(types().at(-1), MessageType.Error);

  service.answerApproval(requests()[1]!.requestId, true);
  await reply;
  assert.deepEqual(ran, ["a.txt", "b.txt"]);
});

test("a decline ends the turn: no more text, no more requests (BR-019, TS-029)", async () => {
  const answers: boolean[] = [];
  const { service, sent, requests } = start(async function* (_text, requestApproval) {
    yield chunk("I'll run it.");
    answers.push(await requestApproval(command("echo hi > hi.txt")));
    yield chunk("I'll try another way.");
    answers.push(await requestApproval(command("touch hi.txt")));
    yield { kind: AgentEventKind.ToolDenied, message: "declined" };
    throw new Error("interrupted");
  });

  const reply = service.handlePrompt("e1", "Run: echo hi > hi.txt");
  await nextTurn();
  const { requestId, action } = requests()[0]!;
  service.answerApproval(requestId, false);
  await reply;

  assert.deepEqual(answers, [false, false]);
  assert.deepEqual(sent, [
    { type: MessageType.ReplyChunk, exchangeId: "e1", text: "I'll run it." },
    { type: MessageType.ApprovalRequest, exchangeId: "e1", requestId, action },
    { type: MessageType.ApprovalResolved, exchangeId: "e1", requestId, approved: false },
    { type: MessageType.ReplyComplete, exchangeId: "e1" },
  ]);
});

test("a decline also declines the other requests that are waiting (BR-019)", async () => {
  let answers: boolean[] = [];
  const { service, requests } = start(async function* (_text, requestApproval) {
    answers = await Promise.all([requestApproval(command("one")), requestApproval(command("two"))]);
    yield complete;
  });
  const reply = service.handlePrompt("e1", "Run one and two");
  await nextTurn();
  service.answerApproval(requests()[1]!.requestId, false);
  await reply;
  assert.deepEqual(answers, [false, false]);
});

test("Claude can ask again after the prompt that follows a decline (TS-029)", async () => {
  const { service, requests } = start(async function* (text, requestApproval) {
    await requestApproval(command(text));
    yield complete;
  });
  const first = service.handlePrompt("e1", "hi.txt");
  await nextTurn();
  service.answerApproval(requests()[0]!.requestId, false);
  await first;

  const second = service.handlePrompt("e2", "hello.txt");
  await nextTurn();
  assert.deepEqual(requests()[1]?.action, command("hello.txt"));
  assert.equal(requests()[1]?.exchangeId, "e2");
  service.answerApproval(requests()[1]!.requestId, true);
  await second;
});

test("a prompt sent while a request waits is not an answer and waits its turn (BR-018, TS-036)", async () => {
  const prompts: string[] = [];
  const { service, requests, types } = start(async function* (text, requestApproval) {
    prompts.push(text);
    if (text !== "yes") {
      await requestApproval(command("echo hi > hi.txt"));
    }
    yield complete;
  });
  const first = service.handlePrompt("e1", "Run: echo hi > hi.txt");
  const second = service.handlePrompt("e2", "yes");
  await nextTurn();
  assert.deepEqual(prompts, ["Run: echo hi > hi.txt"]);
  assert.deepEqual(types(), [MessageType.ApprovalRequest]);

  service.answerApproval(requests()[0]!.requestId, true);
  await Promise.all([first, second]);
  assert.deepEqual(prompts, ["Run: echo hi > hi.txt", "yes"]);
});

test("closing declines what is waiting, stops Claude and drops queued prompts (BR-009, TS-020)", async () => {
  const prompts: string[] = [];
  const answers: boolean[] = [];
  let stopped = false;
  const { service, types } = start(async function* (text, requestApproval, signal) {
    prompts.push(text);
    signal.addEventListener("abort", () => (stopped = true));
    answers.push(await requestApproval(command("echo hi > hi.txt")));
    answers.push(await requestApproval(command("echo again")));
    yield chunk("Still going.");
    yield complete;
  });
  const first = service.handlePrompt("e1", "Run: echo hi > hi.txt");
  const second = service.handlePrompt("e2", "And another");
  await nextTurn();
  service.close();
  await Promise.all([first, second]);

  assert.equal(stopped, true);
  assert.deepEqual(answers, [false, false]);
  assert.deepEqual(prompts, ["Run: echo hi > hi.txt"]);
  assert.deepEqual(types(), [MessageType.ApprovalRequest]);
});

test("a request that arrives after its reply has ended is declined without asking (BR-010)", async () => {
  let askLate: (() => Promise<boolean>) | undefined;
  const { service, requests } = start(async function* (_text, requestApproval) {
    askLate = () => requestApproval(command("too late"));
    yield complete;
  });
  await service.handlePrompt("e1", "hi");
  assert.equal(await askLate?.(), false);
  assert.equal(requests().length, 0);
});

test("a failure is shown as an error and the next prompt still works", async () => {
  const { service, sent } = start(async function* (text) {
    if (text === "fail") {
      throw new Error("Not logged in");
    }
    yield complete;
  });
  await service.handlePrompt("e1", "fail");
  await service.handlePrompt("e2", "hi");
  assert.deepEqual(sent, [
    { type: MessageType.Error, exchangeId: "e1", message: "Not logged in" },
    { type: MessageType.ReplyComplete, exchangeId: "e2" },
  ]);
});

test("a reply that ends without a result is shown as an error instead of working forever", async () => {
  const { service, types } = startWithEvents([chunk("Half a")]);
  await service.handlePrompt("e1", "hi");
  assert.deepEqual(types(), [MessageType.ReplyChunk, MessageType.Error]);
});
