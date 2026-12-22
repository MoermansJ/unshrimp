import { test } from "node:test";
import assert from "node:assert/strict";
import { setImmediate as nextTurn } from "node:timers/promises";
import type { HookInput, Options, SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { ClaudeAgentGateway } from "./claude-agent-gateway.ts";
import { ApprovalActionKind } from "../../../domain/approval/approval-action-kind.ts";
import { AgentEventKind } from "../../../usecase/port/outbound/agent-event/agent-event-kind.ts";
import type { AgentEvent } from "../../../usecase/port/outbound/agent-event/agent-event.ts";
import type { RequestApproval } from "../../../usecase/port/outbound/agent-port/request-approval.ts";

const open = new AbortController().signal;
const approve: RequestApproval = async () => true;

function sdk(message: Record<string, unknown>): SDKMessage {
  return { session_id: "s1", parent_tool_use_id: null, ...message } as unknown as SDKMessage;
}

function textStart(): SDKMessage {
  return sdk({ type: "stream_event", event: { type: "content_block_start", content_block: { type: "text", text: "" } } });
}

function textDelta(text: string, parent: string | null = null): SDKMessage {
  const event = { type: "content_block_delta", delta: { type: "text_delta", text } };
  return sdk({ type: "stream_event", event, parent_tool_use_id: parent });
}

function result(fields: Record<string, unknown> = {}): SDKMessage {
  return sdk({ type: "result", subtype: "success", is_error: false, permission_denials: [], ...fields });
}

function gatewayWith(...replies: SDKMessage[][]) {
  const options: Options[] = [];
  const gateway = new ClaudeAgentGateway(async function* (params) {
    options.push(params.options!);
    yield* replies[options.length - 1] ?? [result()];
  });
  return { gateway, options };
}

async function collect(events: AsyncIterable<AgentEvent>): Promise<AgentEvent[]> {
  const collected: AgentEvent[] = [];
  for await (const event of events) {
    collected.push(event);
  }
  return collected;
}

test("streams text and a completion, with a blank line between separate texts", async () => {
  const { gateway } = gatewayWith([textStart(), textDelta("Let me "), textDelta("look."), textStart(), textDelta("Done."), result()]);
  assert.deepEqual(await collect(gateway.sendPrompt("hi", approve, open)), [
    { kind: AgentEventKind.Chunk, text: "Let me " },
    { kind: AgentEventKind.Chunk, text: "look." },
    { kind: AgentEventKind.Chunk, text: "\n\n" },
    { kind: AgentEventKind.Chunk, text: "Done." },
    { kind: AgentEventKind.Complete },
  ]);
});

test("leaves out what a subagent says to Claude", async () => {
  const { gateway } = gatewayWith([textDelta("internal", "tool-1"), result()]);
  assert.deepEqual(await collect(gateway.sendPrompt("hi", approve, open)), [{ kind: AgentEventKind.Complete }]);
});

test("continues the same Claude session with every prompt, and only its own", async () => {
  const { gateway, options } = gatewayWith([sdk({ type: "assistant", session_id: "s1" }), result()]);
  await collect(gateway.sendPrompt("one", approve, open));
  await collect(gateway.sendPrompt("two", approve, open));
  assert.equal(options[0]!.resume, undefined);
  assert.equal(options[1]!.resume, "s1");

  const other = gatewayWith();
  await collect(other.gateway.sendPrompt("three", approve, open));
  assert.equal(other.options[0]!.resume, undefined);
});

async function beforeToolUse(options: Options, tool: string, input: object = {}, extra: object = {}) {
  const hook = options.hooks!.PreToolUse![0]!.hooks[0]!;
  const event = { hook_event_name: "PreToolUse", tool_name: tool, tool_input: input, tool_use_id: "t1", ...extra };
  const output = await hook(event as unknown as HookInput, "t1", { signal: open });
  assert.ok(!("async" in output));
  const decision = output.hookSpecificOutput;
  return { goesOn: output.continue, decision: decision?.hookEventName === "PreToolUse" ? decision : undefined };
}

test("holds an action until it is approved, then has Claude check it once more (BR-010)", async () => {
  const { gateway, options } = gatewayWith();
  const asked: unknown[] = [];
  let answer: (approved: boolean) => void = () => {};
  const requestApproval: RequestApproval = (action) => {
    asked.push(action);
    return new Promise((resolve) => (answer = resolve));
  };
  await collect(gateway.sendPrompt("hi", requestApproval, open));

  let settled = false;
  const held = beforeToolUse(options[0]!, "Bash", { command: "ls" }).finally(() => (settled = true));
  await nextTurn();
  assert.deepEqual(asked, [{ kind: ApprovalActionKind.Command, command: "ls" }]);
  assert.equal(settled, false);
  answer(true);
  const { decision } = await held;
  assert.equal(decision?.permissionDecision, "ask");
});

test("a decline ends Claude's turn, also when a subagent asked (BR-019)", async () => {
  const { gateway, options } = gatewayWith();
  await collect(gateway.sendPrompt("hi", async () => false, open));
  const { goesOn, decision } = await beforeToolUse(options[0]!, "Bash", { command: "ls" });
  assert.equal(decision?.permissionDecision, "deny");
  assert.equal(goesOn, false);
  assert.equal(options[0]!.abortController!.signal.aborted, false);
  await beforeToolUse(options[0]!, "Bash", { command: "ls" }, { agent_id: "a1" });
  assert.equal(options[0]!.abortController!.signal.aborted, true);
});

test("asks for everything but actions that change nothing (BR-010, TS-028)", async () => {
  const { gateway, options } = gatewayWith();
  await collect(gateway.sendPrompt("hi", async () => false, open));
  assert.equal(options[0]!.permissionMode, "default");
  for (const tool of ["Bash", "PowerShell", "Edit", "Write", "NotebookEdit", "WebFetch", "Skill", "mcp__mail__send", "SomethingNew"]) {
    assert.equal((await beforeToolUse(options[0]!, tool)).decision?.permissionDecision, "deny", tool);
  }
  for (const tool of ["Read", "Glob", "Grep"]) {
    assert.equal((await beforeToolUse(options[0]!, tool)).decision, undefined, tool);
  }
});

test("does not ask twice for the same action, but does when its input has changed (BR-012)", async () => {
  const { gateway, options } = gatewayWith();
  let asked = 0;
  await collect(gateway.sendPrompt("hi", async () => ++asked === 1, open));
  await beforeToolUse(options[0]!, "Bash", { command: "ls" });
  const check = (command: string) =>
    options[0]!.canUseTool!("Bash", { command }, { signal: open, toolUseID: "t1", requestId: "q1" });
  assert.equal((await check("ls"))?.behavior, "allow");
  assert.equal(asked, 1);
  assert.equal((await check("rm -r ."))?.behavior, "deny");
  assert.equal(asked, 2);
});

test("reports what the Claude settings blocked, but not what the user declined (TS-027)", async () => {
  const denials = [
    { tool_name: "Bash", tool_use_id: "t1", tool_input: { command: "git push" } },
    { tool_name: "WebFetch", tool_use_id: "t2", tool_input: { url: "https://example.com" } },
  ];
  const gateway = new ClaudeAgentGateway(async function* ({ options }) {
    await options!.canUseTool!("WebFetch", {}, { signal: open, toolUseID: "t2", requestId: "q1" });
    yield result({ permission_denials: denials });
  });
  assert.deepEqual(await collect(gateway.sendPrompt("Run git push", async () => false, open)), [
    { kind: AgentEventKind.ToolDenied, message: "Blocked by the Claude settings: git push" },
    { kind: AgentEventKind.Complete },
  ]);
});

test("fails with Claude's own explanation", async () => {
  const failed = gatewayWith([result({ subtype: "error_during_execution", errors: ["It broke"] })]);
  await assert.rejects(collect(failed.gateway.sendPrompt("hi", approve, open)), /It broke/);
  const loggedOut = gatewayWith([result({ is_error: true, result: "Please run /login" })]);
  await assert.rejects(collect(loggedOut.gateway.sendPrompt("hi", approve, open)), /Please run \/login/);
});

test("stops Claude when the page closes (BR-009)", async () => {
  const { gateway, options } = gatewayWith([textDelta("Once"), result()]);
  const closing = new AbortController();
  const events = gateway.sendPrompt("Tell me a story", approve, closing.signal)[Symbol.asyncIterator]();
  await events.next();
  assert.equal(options[0]!.abortController!.signal.aborted, false);
  closing.abort();
  assert.equal(options[0]!.abortController!.signal.aborted, true);
});
