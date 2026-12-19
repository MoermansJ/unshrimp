import { test } from "node:test";
import assert from "node:assert/strict";
import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { ClaudeAgentGateway, TOOL_DENIED_MESSAGE } from "./claude-agent-gateway.ts";
import { SdkMessageType } from "./sdk-message/sdk-message-type.ts";
import { SdkSystemMessageSubtype } from "./sdk-message/sdk-system-message-subtype.ts";
import { SdkResultSubtype } from "./sdk-message/sdk-result-subtype.ts";
import { SdkStreamEventType } from "./sdk-message/sdk-stream-event-type.ts";
import { SdkContentBlockDeltaType } from "./sdk-message/sdk-content-block-delta-type.ts";
import { AgentEventKind } from "../../../usecase/port/outbound/agent-event/agent-event-kind.ts";
import type { AgentEvent } from "../../../usecase/port/outbound/agent-event/agent-event.ts";

function textDelta(text: string): SDKMessage {
  return {
    type: SdkMessageType.StreamEvent,
    event: {
      type: SdkStreamEventType.ContentBlockDelta,
      index: 0,
      delta: { type: SdkContentBlockDeltaType.TextDelta, text },
    },
  } as unknown as SDKMessage;
}

function result(permissionDenials: unknown[] = []): SDKMessage {
  return {
    type: SdkMessageType.Result,
    subtype: SdkResultSubtype.Success,
    permission_denials: permissionDenials,
  } as unknown as SDKMessage;
}

function permissionDenied(message: string): SDKMessage {
  return {
    type: SdkMessageType.System,
    subtype: SdkSystemMessageSubtype.PermissionDenied,
    message,
  } as unknown as SDKMessage;
}

async function collect(events: AsyncIterable<AgentEvent>): Promise<AgentEvent[]> {
  const collected: AgentEvent[] = [];
  for await (const event of events) {
    collected.push(event);
  }
  return collected;
}

test("maps text deltas and a clean result into chunk and complete events", async () => {
  const gateway = new ClaudeAgentGateway(async function* () {
    yield textDelta("Paris");
    yield textDelta(" is the capital.");
    yield result();
  });
  const events = await collect(gateway.sendPrompt("What's the capital of France?"));
  assert.deepEqual(events, [
    { kind: AgentEventKind.Chunk, text: "Paris" },
    { kind: AgentEventKind.Chunk, text: " is the capital." },
    { kind: AgentEventKind.Complete },
  ]);
});

test("reacts to the permission_denied system message as soon as it arrives", async () => {
  const gateway = new ClaudeAgentGateway(async function* () {
    yield permissionDenied("bash needs approval; not available here.");
    yield result([{ tool_name: "Bash" }]);
  });
  const events = await collect(gateway.sendPrompt("Delete all files in this folder"));
  assert.deepEqual(events, [
    { kind: AgentEventKind.ToolDenied, message: "bash needs approval; not available here." },
  ]);
});

test("falls back to the result's permission_denials if no permission_denied message arrived", async () => {
  const gateway = new ClaudeAgentGateway(async function* () {
    yield result([{ tool_name: "Bash" }]);
  });
  const events = await collect(gateway.sendPrompt("Delete all files in this folder"));
  assert.deepEqual(events, [{ kind: AgentEventKind.ToolDenied, message: TOOL_DENIED_MESSAGE }]);
});
