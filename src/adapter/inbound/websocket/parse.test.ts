import { test } from "node:test";
import assert from "node:assert/strict";
import { parseClientMessage } from "./parse.ts";
import { ProtocolError } from "../../../domain/error/protocol-error.ts";
import { MessageType } from "../../../domain/message/message-type.ts";

test("parses a valid prompt message", () => {
  const msg = parseClientMessage(
    JSON.stringify({ type: MessageType.Prompt, exchangeId: "e1", text: "What's 2+2?" })
  );
  assert.deepEqual(msg, { type: MessageType.Prompt, exchangeId: "e1", text: "What's 2+2?" });
});

test("rejects invalid JSON", () => {
  assert.throws(() => parseClientMessage("not json"), ProtocolError);
});

test("rejects a JSON value that is not an object", () => {
  assert.throws(() => parseClientMessage("42"), ProtocolError);
  assert.throws(() => parseClientMessage("null"), ProtocolError);
  assert.throws(() => parseClientMessage("[1,2,3]"), ProtocolError);
  assert.throws(() => parseClientMessage('"hello"'), ProtocolError);
});

test("rejects an unknown message type", () => {
  assert.throws(
    () => parseClientMessage(JSON.stringify({ type: "bogus", exchangeId: "e1", text: "hi" })),
    ProtocolError
  );
});

test("rejects a missing or empty exchangeId", () => {
  assert.throws(
    () => parseClientMessage(JSON.stringify({ type: MessageType.Prompt, text: "hi" })),
    ProtocolError
  );
  assert.throws(
    () =>
      parseClientMessage(JSON.stringify({ type: MessageType.Prompt, exchangeId: "", text: "hi" })),
    ProtocolError
  );
});

test("rejects a missing or non-string text", () => {
  assert.throws(
    () => parseClientMessage(JSON.stringify({ type: MessageType.Prompt, exchangeId: "e1" })),
    ProtocolError
  );
  assert.throws(
    () =>
      parseClientMessage(JSON.stringify({ type: MessageType.Prompt, exchangeId: "e1", text: 5 })),
    ProtocolError
  );
});
