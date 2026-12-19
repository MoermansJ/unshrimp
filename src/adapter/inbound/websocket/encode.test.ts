import { test } from "node:test";
import assert from "node:assert/strict";
import { encodeServerMessage } from "./encode.ts";
import { MessageType } from "../../../domain/message/message-type.ts";
import type { ServerMessage } from "../../../domain/message/server-message.ts";

test("round-trips every server message variant through JSON", () => {
  const messages: ServerMessage[] = [
    { type: MessageType.ReplyChunk, exchangeId: "e1", text: "Paris" },
    { type: MessageType.ReplyComplete, exchangeId: "e1" },
    {
      type: MessageType.ToolDenied,
      exchangeId: "e1",
      message: "bash needs approval; not available here.",
    },
    { type: MessageType.Error, exchangeId: "e1", message: "something went wrong" },
  ];
  for (const message of messages) {
    assert.deepEqual(JSON.parse(encodeServerMessage(message)), message);
  }
});
