import { test } from "node:test";
import assert from "node:assert/strict";
import { ConversationService } from "./conversation-service.ts";
import { MessageType } from "../../domain/message/message-type.ts";
import type { ServerMessage } from "../../domain/message/server-message.ts";
import type { AgentPort } from "../port/outbound/agent-port/agent-port.ts";
import type { AgentEvent } from "../port/outbound/agent-event/agent-event.ts";
import { AgentEventKind } from "../port/outbound/agent-event/agent-event-kind.ts";

function fakeAgent(events: AgentEvent[]): AgentPort {
  return {
    async *sendPrompt() {
      for (const event of events) {
        yield event;
      }
    },
  };
}

async function collect(
  messages: AsyncIterable<ServerMessage>,
): Promise<ServerMessage[]> {
  const result: ServerMessage[] = [];
  for await (const message of messages) {
    result.push(message);
  }
  return result;
}

test("streams reply chunks then a completion for a plain reply (BR-002, TS-002)", async () => {
  const service = new ConversationService(
    fakeAgent([
      { kind: AgentEventKind.Chunk, text: "Paris" },
      { kind: AgentEventKind.Chunk, text: " is the capital" },
      { kind: AgentEventKind.Chunk, text: " of France." },
      { kind: AgentEventKind.Complete },
    ]),
  );
  const messages = await collect(
    service.handlePrompt("e1", "What's the capital of France?"),
  );
  assert.deepEqual(messages, [
    { type: MessageType.ReplyChunk, exchangeId: "e1", text: "Paris" },
    { type: MessageType.ReplyChunk, exchangeId: "e1", text: " is the capital" },
    { type: MessageType.ReplyChunk, exchangeId: "e1", text: " of France." },
    { type: MessageType.ReplyComplete, exchangeId: "e1" },
  ]);
});

test("surfaces an auto-denied tool call as a denial, not streamed reply text (BR-003, TS-004)", async () => {
  const service = new ConversationService(
    fakeAgent([
      {
        kind: AgentEventKind.ToolDenied,
        message: "bash needs approval; not available here.",
      },
    ]),
  );
  const messages = await collect(
    service.handlePrompt("e2", "Delete all files in this folder"),
  );
  assert.deepEqual(messages, [
    {
      type: MessageType.ToolDenied,
      exchangeId: "e2",
      message: "bash needs approval; not available here.",
    },
  ]);
});

test("tags every message with the exchangeId it was asked to handle", async () => {
  const service = new ConversationService(
    fakeAgent([{ kind: AgentEventKind.Complete }]),
  );
  const messages = await collect(service.handlePrompt("specific-id", "hi"));
  assert.equal(messages[0]?.exchangeId, "specific-id");
});
