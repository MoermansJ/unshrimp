import { test } from "node:test";
import assert from "node:assert/strict";
import { SessionService } from "./session-service.ts";
import { MessageType } from "../../domain/message/message-type.ts";
import type { ServerMessage } from "../../domain/message/server-message.ts";
import type { PastExchange } from "../../domain/session/past-exchange.ts";
import type { ConversationPort } from "../port/inbound/conversation-port/conversation-port.ts";

const past: PastExchange = { id: "e1", input: "Remember 42", startedAt: 1, finishedAt: 2, messages: [] };
const sessions = [{ id: "s1", title: "Fix login", lastUsedAt: 5 }];

function setUp(read: () => Promise<PastExchange[]> = async () => [past]) {
  const sent: ServerMessage[] = [];
  const calls: string[] = [];
  const service = new SessionService(
    { projectFolder: "C:\\demo", list: async () => sessions, read },
    (sessionId) => {
      calls.push(`open ${sessionId}`);
      return { close: () => void calls.push(`close ${sessionId}`) } as unknown as ConversationPort;
    },
    { send: (message) => sent.push(message) },
  );
  return { service, sent, calls };
}

const list = { type: MessageType.SessionList, projectFolder: "C:\\demo", sessions };

test("opens an earlier session with its title and history (TS-002)", async () => {
  const { service, sent, calls } = setUp();
  await service.showList();
  await service.open("s1");
  assert.deepEqual(sent, [list, { type: MessageType.SessionOpened, title: "Fix login", history: [past] }]);
  assert.deepEqual(calls, ["open s1"]);
  assert.ok(service.conversation);
});

test("opens a fresh session without history (TS-005)", async () => {
  const { service, sent, calls } = setUp(async () => assert.fail("must not read"));
  await service.open(undefined);
  assert.deepEqual(sent, [{ type: MessageType.SessionOpened, history: [] }]);
  assert.deepEqual(calls, ["open undefined"]);
});

test("a session that cannot be read does not open (TS-006)", async () => {
  const { service, sent, calls } = setUp(() => Promise.reject(new Error("gone")));
  await service.open("s1");
  assert.deepEqual(sent, [{ type: MessageType.SessionUnreadable, message: "This session cannot be read." }, list]);
  assert.deepEqual(calls, []);
  assert.equal(service.conversation, undefined);
});

test("leaving or switching ends everything in the open session (BR-003, BR-009, TS-004)", async () => {
  const { service, sent, calls } = setUp();
  await service.open("s1");
  await service.open(undefined);
  await service.leave();
  assert.deepEqual(calls, ["open s1", "close s1", "open undefined", "close undefined"]);
  assert.deepEqual(sent.at(-1), list);
  assert.equal(service.conversation, undefined);
});

test("a session that is still being read does not open once the page is closed (BR-009)", async () => {
  let finishReading!: (history: PastExchange[]) => void;
  const { service, sent, calls } = setUp(() => new Promise((resolve) => (finishReading = resolve)));
  const opening = service.open("s1");
  service.close();
  finishReading([past]);
  await opening;
  assert.deepEqual([sent, calls], [[], []]);
});

test("only the latest choice opens when sessions are chosen quickly after each other", async () => {
  const waiting: ((history: PastExchange[]) => void)[] = [];
  const { service, sent, calls } = setUp(() => new Promise((resolve) => waiting.push(resolve)));
  const first = service.open("s1");
  const second = service.open("s2");
  await service.leave();
  waiting.forEach((finish) => finish([past]));
  await Promise.all([first, second]);
  assert.deepEqual([sent, calls], [[list], []]);
});
