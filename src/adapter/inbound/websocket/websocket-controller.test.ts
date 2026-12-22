import { test } from "node:test";
import assert from "node:assert/strict";
import { handleConnection } from "./websocket-controller.ts";
import { MessageType } from "../../../domain/message/message-type.ts";
import type { ServerMessage } from "../../../domain/message/server-message.ts";
import type { ConversationPort } from "../../../usecase/port/inbound/conversation-port/conversation-port.ts";

class FakeSocket {
  sent: string[] = [];
  private messageHandler?: (data: { toString(): string }) => unknown;

  on(event: string, handler: (data: { toString(): string }) => unknown): void {
    if (event === "message") {
      this.messageHandler = handler;
    }
  }

  send(data: string): void {
    this.sent.push(data);
  }

  receive(raw: string): unknown {
    return this.messageHandler?.({ toString: () => raw });
  }
}

test("parses an incoming prompt and sends back every streamed server message", async () => {
  const socket = new FakeSocket();
  const messages: ServerMessage[] = [
    { type: MessageType.ReplyChunk, exchangeId: "e1", text: "Paris" },
    { type: MessageType.ReplyComplete, exchangeId: "e1" },
  ];
  let receivedExchangeId: string | undefined;
  let receivedText: string | undefined;
  const conversation: ConversationPort = {
    async *handlePrompt(exchangeId, text) {
      receivedExchangeId = exchangeId;
      receivedText = text;
      for (const message of messages) {
        yield message;
      }
    },
  };

  handleConnection(socket as unknown as Parameters<typeof handleConnection>[0], conversation);
  await socket.receive(JSON.stringify({ type: MessageType.Prompt, exchangeId: "e1", text: "hi" }));

  assert.equal(receivedExchangeId, "e1");
  assert.equal(receivedText, "hi");
  assert.deepEqual(
    socket.sent.map((raw) => JSON.parse(raw)),
    messages
  );
});

test("refuses an answer when no request is waiting, without calling the conversation", async () => {
  const socket = new FakeSocket();
  let called = false;
  const conversation: ConversationPort = {
    async *handlePrompt() {
      called = true;
    },
  };

  handleConnection(socket as unknown as Parameters<typeof handleConnection>[0], conversation);
  await socket.receive(
    JSON.stringify({ type: MessageType.ApprovalAnswer, requestId: "r1", approved: true })
  );

  assert.equal(called, false);
  assert.deepEqual(socket.sent.map((raw) => JSON.parse(raw).type), [MessageType.Error]);
});

test("sends an error message instead of calling the conversation when the raw message is malformed", async () => {
  const socket = new FakeSocket();
  let called = false;
  const conversation: ConversationPort = {
    async *handlePrompt() {
      called = true;
    },
  };

  handleConnection(socket as unknown as Parameters<typeof handleConnection>[0], conversation);
  await socket.receive("not json");

  assert.equal(called, false);
  assert.equal(socket.sent.length, 1);
  const sent = JSON.parse(socket.sent[0]!);
  assert.equal(sent.type, MessageType.Error);
  assert.equal(sent.exchangeId, "");
});
