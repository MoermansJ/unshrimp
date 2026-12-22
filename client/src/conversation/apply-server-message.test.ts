import { expect, test } from "vitest";
import { MessageType } from "../domain/message/message-type.ts";
import { applyServerMessage } from "./apply-server-message.ts";
import { ExchangeStatus } from "./exchange-status.ts";
import type { Exchange } from "./exchange.ts";

const older: Exchange = {
  id: "older",
  prompt: "What's 2+2?",
  reply: "4.",
  status: ExchangeStatus.Complete,
  startedAt: 0,
  finishedAt: 1000,
};
const newest: Exchange = {
  id: "newest",
  prompt: "What's the capital of France?",
  reply: "Paris",
  status: ExchangeStatus.Working,
  startedAt: 2000,
};

test("adds a chunk to its own exchange only", () => {
  const result = applyServerMessage(
    [newest, older],
    { type: MessageType.ReplyChunk, exchangeId: "newest", text: " is the capital" },
    3000,
  );

  expect(result).toEqual([{ ...newest, reply: "Paris is the capital" }, older]);
});

test("finishes the exchange when the reply is complete", () => {
  const [result] = applyServerMessage([newest], { type: MessageType.ReplyComplete, exchangeId: "newest" }, 9000);

  expect(result).toEqual({ ...newest, status: ExchangeStatus.Complete, finishedAt: 9000 });
});

test("keeps a denial and an error apart", () => {
  const [denied] = applyServerMessage(
    [newest],
    { type: MessageType.ToolDenied, exchangeId: "newest", message: "not permitted" },
    9000,
  );
  const [failed] = applyServerMessage(
    [newest],
    { type: MessageType.Error, exchangeId: "newest", message: "broken" },
    9000,
  );

  expect(denied).toMatchObject({ status: ExchangeStatus.Denied, reply: "not permitted" });
  expect(failed).toMatchObject({ status: ExchangeStatus.Failed, reply: "broken" });
});
