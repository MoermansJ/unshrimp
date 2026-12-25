import { expect, test } from "vitest";
import { MessageType } from "../domain/message/message-type.ts";
import type { ServerMessage } from "../domain/message/server-message.ts";
import { ExchangeKind } from "./exchange-kind.ts";
import { ExchangeStatus } from "./exchange-status.ts";
import type { Exchange } from "./exchange.ts";
import { updateConversation } from "./update-conversation.ts";

const working: Exchange = { id: "e1", kind: ExchangeKind.Prompt, prompt: "one", parts: [], status: ExchangeStatus.Working, startedAt: 0 };
const queued: Exchange = { ...working, id: "e2", prompt: "Delete the logs", status: ExchangeStatus.Queued };
const takenBack = { type: MessageType.InputTakenBack, exchangeId: "e2" } as const;

test("input that is taken back leaves the list and returns to the input (TS-034)", () => {
  expect(updateConversation({ exchanges: [queued, working], draft: "" }, takenBack, 0)).toEqual({
    exchanges: [working],
    draft: "Delete the logs",
  });
});

test("input that is taken back does not replace what is being typed", () => {
  expect(updateConversation({ exchanges: [queued], draft: "half" }, takenBack, 0).draft).toBe("half\nDelete the logs");
});

test("a message about stages leaves the conversation as it is (TS-006)", () => {
  const conversation = { exchanges: [], draft: "also check", session: { title: "Prices" } };
  const list: ServerMessage = { type: MessageType.StageList, features: [], unreadableRecords: [], stages: [] };
  expect(updateConversation(conversation, list, 0)).toBe(conversation);
});
