import { test } from "node:test";
import assert from "node:assert/strict";
import { setImmediate as nextTurn } from "node:timers/promises";
import type { HookInput, Options } from "@anthropic-ai/claude-agent-sdk";
import { join } from "node:path";
import { FakeClaude, PROJECT_FOLDER } from "./fake-claude.ts";
import { ApprovalMode } from "../../../domain/settings/approval-mode.ts";
import { EffortLevel } from "../../../domain/settings/effort-level.ts";
import { CommandOutcomeKind } from "../../../domain/command/command-outcome-kind.ts";
import { ApprovalActionKind } from "../../../domain/approval/approval-action-kind.ts";
import { AgentEventKind } from "../../../usecase/port/outbound/agent-event/agent-event-kind.ts";
import type { RequestApproval } from "../../../usecase/port/outbound/agent-port/request-approval.ts";

const open = new AbortController().signal;
const textStart = {
  type: "stream_event",
  event: { type: "content_block_start", content_block: { type: "text", text: "" } },
};

function textDelta(text: string, parent: string | null = null) {
  const event = { type: "content_block_delta", delta: { type: "text_delta", text } };
  return { type: "stream_event", event, parent_tool_use_id: parent };
}

function result(fields: object = {}) {
  return { type: "result", subtype: "success", is_error: false, permission_denials: [], ...fields };
}

function started(uuid: string) {
  return { type: "user", isReplay: true, uuid, message: { role: "user", content: "" } };
}

test("streams text and the end of the turn, with a blank line between separate texts", async () => {
  const claude = new FakeClaude();
  claude.session.send("p1", "hi");
  await claude.emit(started("p1"), textStart, textDelta("Let me "), textDelta("look."), textStart, textDelta("Done."), result());
  assert.deepEqual(claude.events, [
    { kind: AgentEventKind.PromptStarted, promptId: "p1" },
    { kind: AgentEventKind.Chunk, text: "Let me " },
    { kind: AgentEventKind.Chunk, text: "look." },
    { kind: AgentEventKind.Chunk, text: "\n\n" },
    { kind: AgentEventKind.Chunk, text: "Done." },
    { kind: AgentEventKind.TurnEnded },
  ]);
});

test("leaves out what a subagent says to Claude", async () => {
  const claude = new FakeClaude();
  claude.session.send("p1", "hi");
  await claude.emit(textDelta("internal", "tool-1"), result());
  assert.deepEqual(claude.events, [{ kind: AgentEventKind.TurnEnded }]);
});

test("one Claude gets every prompt of the session, also during its work (TS-032)", async () => {
  const claude = new FakeClaude();
  claude.session.send("p1", "one");
  await claude.emit(started("p1"));
  claude.session.send("p2", "two");
  await claude.emit(started("p2"), result());
  assert.equal(claude.options.length, 1);
  assert.deepEqual(claude.prompts.map(({ uuid, message }) => [uuid, message.content]), [["p1", "one"], ["p2", "two"]]);
  assert.deepEqual(claude.events.map(({ kind }) => kind), [
    AgentEventKind.PromptStarted,
    AgentEventKind.PromptStarted,
    AgentEventKind.TurnEnded,
  ]);
});

test("after a crash the next prompt continues the same session", async () => {
  const claude = new FakeClaude();
  claude.session.send("p1", "one");
  await claude.emit(started("p1"), { type: "assistant" });
  claude.session.send("p2", "two");
  await claude.end(new Error("It broke"));
  assert.deepEqual(claude.events.at(-1), { kind: AgentEventKind.TurnEnded, failure: "It broke" });
  assert.equal(claude.options[0]!.resume, undefined);
  assert.equal(claude.options[1]!.resume, "s1");
  await claude.settle();
  assert.deepEqual(claude.prompts.map(({ uuid }) => uuid), ["p1", "p2", "p2"]);
});

test("a Claude that cannot start fails every prompt once instead of trying forever", async () => {
  const claude = new FakeClaude();
  claude.session.send("p1", "one");
  claude.session.send("p2", "two");
  await claude.end();
  await claude.end();
  await claude.end();
  const failure = "Claude stopped before finishing its reply.";
  assert.deepEqual(claude.events, [
    { kind: AgentEventKind.TurnEnded, failure },
    { kind: AgentEventKind.TurnEnded, failure },
  ]);
  assert.equal(claude.options.length, 2);
});

test("stopping interrupts Claude without ending the session (BR-019)", async () => {
  const claude = new FakeClaude();
  claude.session.send("p1", "one");
  await claude.emit(started("p1"));
  await claude.session.stop("p1");
  assert.deepEqual(claude.calls, ["interrupt"]);
  assert.equal(claude.options[0]!.abortController!.signal.aborted, false);
});

test("stopping a prompt Claude has not started yet takes it back", async () => {
  const claude = new FakeClaude();
  claude.stillQueued = ["p1"];
  claude.session.send("p1", "one");
  await claude.session.stop("p1");
  assert.deepEqual(claude.calls, ["interrupt", "cancel p1"]);
  assert.deepEqual(claude.events, [{ kind: AgentEventKind.TurnEnded }]);
});

test("a queued prompt can be taken back until Claude starts it (TS-034)", async () => {
  const claude = new FakeClaude();
  claude.session.send("p1", "one");
  claude.session.send("p2", "two");
  await claude.emit(started("p1"));
  assert.equal(await claude.session.takeBack("p2"), true);
  assert.equal(await claude.session.takeBack("p1"), false);
  assert.deepEqual(claude.calls, ["cancel p2"]);
});

test("a prompt that has not reached Claude yet can be taken back too", async () => {
  const claude = new FakeClaude();
  claude.refusedCancels = 1;
  claude.session.send("p1", "one");
  assert.equal(await claude.session.takeBack("p1"), true);
  assert.deepEqual(claude.calls, ["cancel p1", "cancel p1"]);
});

async function beforeToolUse(options: Options, tool: string, input: object = {}, extra: object = {}) {
  const hook = options.hooks!.PreToolUse![0]!.hooks[0]!;
  const event = { hook_event_name: "PreToolUse", tool_name: tool, tool_input: input, tool_use_id: "t1", ...extra };
  const output = await hook(event as unknown as HookInput, "t1", { signal: open });
  assert.ok(!("async" in output));
  const decision = output.hookSpecificOutput;
  return { goesOn: output.continue, decision: decision?.hookEventName === "PreToolUse" ? decision : undefined };
}

function working(requestApproval: RequestApproval) {
  const claude = new FakeClaude(requestApproval);
  claude.session.send("p1", "hi");
  return { claude, options: claude.options[0]! };
}

test("holds an action until it is approved, then has Claude check it once more (BR-010)", async () => {
  const asked: unknown[] = [];
  let answer: (approved: boolean) => void = () => {};
  const { options } = working((action) => {
    asked.push(action);
    return new Promise((resolve) => (answer = resolve));
  });
  let settled = false;
  const held = beforeToolUse(options, "Bash", { command: "ls" }).finally(() => (settled = true));
  await nextTurn();
  assert.deepEqual(asked, [{ kind: ApprovalActionKind.Command, command: "ls" }]);
  assert.equal(settled, false);
  answer(true);
  assert.equal((await held).decision?.permissionDecision, "ask");
});

test("a decline ends Claude's turn, also when a subagent asked (BR-019)", async () => {
  const { claude, options } = working(async () => false);
  const { goesOn, decision } = await beforeToolUse(options, "Bash", { command: "ls" });
  assert.equal(decision?.permissionDecision, "deny");
  assert.equal(goesOn, false);
  assert.deepEqual(claude.calls, []);
  await beforeToolUse(options, "Bash", { command: "ls" }, { agent_id: "a1" });
  assert.deepEqual(claude.calls, ["interrupt"]);
});

test("asks for everything but actions that change nothing (BR-010, TS-028)", async () => {
  const { options } = working(async () => false);
  assert.equal(options.permissionMode, "default");
  for (const tool of ["Bash", "PowerShell", "Edit", "Write", "NotebookEdit", "WebFetch", "Skill", "mcp__mail__send", "SomethingNew"]) {
    assert.equal((await beforeToolUse(options, tool)).decision?.permissionDecision, "deny", tool);
  }
  for (const tool of ["Read", "Glob", "Grep"]) {
    assert.equal((await beforeToolUse(options, tool)).decision, undefined, tool);
  }
});

test("does not ask twice for the same action, but does when its input has changed (BR-012)", async () => {
  let asked = 0;
  const { options } = working(async () => ++asked === 1);
  await beforeToolUse(options, "Bash", { command: "ls" });
  const check = (command: string) =>
    options.canUseTool!("Bash", { command }, { signal: open, toolUseID: "t1", requestId: "q1" });
  assert.equal((await check("ls"))?.behavior, "allow");
  assert.equal(asked, 1);
  assert.equal((await check("rm -r ."))?.behavior, "deny");
  assert.equal(asked, 2);
});

test("reports what the Claude settings blocked, but not what the user declined (TS-027)", async () => {
  const { claude, options } = working(async () => false);
  await options.canUseTool!("WebFetch", {}, { signal: open, toolUseID: "t2", requestId: "q1" });
  const denials = [
    { tool_name: "Bash", tool_use_id: "t1", tool_input: { command: "git push" } },
    { tool_name: "WebFetch", tool_use_id: "t2", tool_input: { url: "https://example.com" } },
  ];
  await claude.emit(result({ permission_denials: denials }));
  assert.deepEqual(claude.events, [
    { kind: AgentEventKind.ToolDenied, message: "Blocked by the Claude settings: git push" },
    { kind: AgentEventKind.TurnEnded },
  ]);
});

test("fails with Claude's own explanation", async () => {
  const claude = new FakeClaude();
  claude.session.send("p1", "one");
  await claude.emit(result({ subtype: "error_during_execution", errors: ["It broke"] }));
  claude.session.send("p2", "two");
  await claude.emit(result({ is_error: true, result: "Please run /login" }));
  assert.deepEqual(claude.events, [
    { kind: AgentEventKind.TurnEnded, failure: "It broke" },
    { kind: AgentEventKind.TurnEnded, failure: "Please run /login" },
  ]);
});

test("ends Claude when the page closes (BR-009)", async () => {
  const claude = new FakeClaude();
  claude.session.send("p1", "Tell me a story");
  claude.session.close();
  assert.equal(claude.options[0]!.abortController!.signal.aborted, true);
  await claude.end(new Error("aborted"));
  assert.deepEqual(claude.events, []);
});

test("reports a command from its approval to its exit code (TS-023)", async () => {
  const { claude, options } = working(async () => true);
  await beforeToolUse(options, "Bash", { command: "exit 3" });
  assert.deepEqual(claude.events, []);
  await options.canUseTool!("Bash", { command: "exit 3" }, { signal: open, toolUseID: "t1", requestId: "q1" });
  const content = [{ type: "tool_result", tool_use_id: "t1", content: "Exit code 3\nbye", is_error: true }];
  await claude.emit({ type: "user", message: { role: "user", content }, tool_use_result: "Error: Exit code 3\nbye" });
  assert.deepEqual(claude.events, [
    { kind: AgentEventKind.CommandStarted, commandId: "t1", command: "exit 3" },
    { kind: AgentEventKind.CommandOutput, commandId: "t1", text: "bye" },
    { kind: AgentEventKind.CommandEnded, commandId: "t1", outcome: { kind: CommandOutcomeKind.Exited, exitCode: 3 } },
  ]);
});

const question = {
  question: "Which color?",
  header: "Color",
  options: [
    { label: "Green", description: "Fresh" },
    { label: "Blue", description: "Calm" },
  ],
  multiSelect: false,
};

test("a question is not an action to approve, and Claude gets the user's own answer (BR-035, TS-038)", async () => {
  const asked: unknown[] = [];
  const claude = new FakeClaude(
    async () => assert.fail("must not ask for approval"),
    async (questions) => (asked.push(...questions), ["Blue"]),
  );
  claude.session.send("p1", "hi");
  const options = claude.options[0]!;
  const input = { questions: [question] };
  assert.equal((await beforeToolUse(options, "AskUserQuestion", input)).decision?.permissionDecision, "ask");
  const answer = await options.canUseTool!("AskUserQuestion", input, { signal: open, toolUseID: "t1", requestId: "q1" });
  assert.deepEqual(asked, [{ text: "Which color?", topic: "Color", options: question.options, allowsSeveral: false }]);
  assert.deepEqual(answer, { behavior: "allow", updatedInput: { ...input, answers: { "Which color?": "Blue" } } });
});

test("a dismissed question stops Claude and is not reported as blocked (TS-067)", async () => {
  const { claude, options } = working(async () => true);
  const input = { questions: [question] };
  const answer = await options.canUseTool!("AskUserQuestion", input, { signal: open, toolUseID: "t1", requestId: "q1" });
  assert.equal(answer?.behavior, "deny");
  assert.ok(answer?.behavior === "deny" && answer.interrupt);
  const denial = { tool_name: "AskUserQuestion", tool_use_id: "t1", tool_input: input };
  await claude.emit(result({ permission_denials: [denial] }));
  assert.deepEqual(claude.events, [{ kind: AgentEventKind.TurnEnded }]);
});

test("passes on what Claude suggests as the next prompt (FR-023)", async () => {
  const { claude } = working(async () => true);
  await claude.emit(result(), { type: "prompt_suggestion", suggestion: "run the tests" });
  assert.deepEqual(claude.events.at(-1), { kind: AgentEventKind.Suggestion, text: "run the tests" });
});

test("adds a typed command to the conversation without asking Claude anything (BR-013, TS-030)", async () => {
  const claude = new FakeClaude();
  claude.session.share({ command: "echo hi", output: "hi", outcome: { kind: CommandOutcomeKind.Exited, exitCode: 0 } });
  await claude.settle();
  const notes = claude.prompts.map(({ uuid, message, shouldQuery }) => ({ uuid: uuid!, text: message.content, shouldQuery }));
  assert.deepEqual(notes.map(({ text, shouldQuery }) => [text, shouldQuery]), [
    ["<bash-input>echo hi</bash-input>", false],
    ["<bash-stdout>hi</bash-stdout><bash-stderr></bash-stderr>", false],
  ]);
  claude.session.send("p1", "hi");
  for (const { uuid } of notes) {
    await claude.emit(started(uuid), result());
  }
  assert.deepEqual(claude.events, []);
  await claude.emit(started("p1"), result());
  assert.deepEqual(claude.events, [
    { kind: AgentEventKind.PromptStarted, promptId: "p1" },
    { kind: AgentEventKind.TurnEnded },
  ]);
});

test("a command that is added during a reply does not hide the end of that reply", async () => {
  const claude = new FakeClaude();
  claude.session.send("p1", "hi");
  await claude.emit(started("p1"));
  claude.session.share({ command: "npm run dev", output: "ready" });
  await claude.settle();
  await claude.emit(...claude.prompts.slice(1).map(({ uuid }) => started(uuid!)), result());
  assert.deepEqual(claude.events.at(-1), { kind: AgentEventKind.TurnEnded });
});

test("does not start Claude again for a command that ends while the page closes (BR-009)", () => {
  const claude = new FakeClaude();
  claude.session.close();
  claude.session.share({ command: "ping", output: "", outcome: { kind: CommandOutcomeKind.Stopped } });
  assert.equal(claude.options.length, 0);
});

const notes = join(PROJECT_FOLDER, "notes.txt");
const redToBlue = { file_path: notes, old_string: "red", new_string: "blue" };
const changeOfNotes = { kind: ApprovalActionKind.FileEdit, path: notes, before: "red", after: "blue", everyOccurrence: false };

function toolResult(id: string, isError = false) {
  const content = [{ type: "tool_result", tool_use_id: id, content: "", is_error: isError }];
  return { type: "user", message: { role: "user", content } };
}

test("Accept edits changes files without a card and shows the change, but asks for the rest (BR-010, BR-015, TS-039, TS-074)", async () => {
  const asked: unknown[] = [];
  const { claude, options } = working(async (action) => (asked.push(action.kind), true));
  await claude.session.setMode(ApprovalMode.AcceptEdits);
  assert.deepEqual(claude.calls, ["mode acceptEdits"]);
  assert.deepEqual(await beforeToolUse(options, "Edit", redToBlue), { goesOn: undefined, decision: undefined });
  assert.deepEqual(claude.events, []);
  await claude.emit(toolResult("t1"));
  assert.deepEqual(claude.events, [{ kind: AgentEventKind.FileChanged, action: changeOfNotes }]);
  assert.deepEqual(asked, []);

  await beforeToolUse(options, "Bash", { command: "echo hi > hi.txt" });
  await beforeToolUse(options, "Edit", { ...redToBlue, file_path: join(PROJECT_FOLDER, ".git", "config") });
  await beforeToolUse(options, "Write", { file_path: join(PROJECT_FOLDER, "..", "other.txt"), content: "" });
  assert.deepEqual(asked, [ApprovalActionKind.Command, ApprovalActionKind.FileEdit, ApprovalActionKind.FileWrite]);
});

test("a change that failed, or that got a card after all, is not shown as changed", async () => {
  const { claude, options } = working(async () => true);
  await claude.session.setMode(ApprovalMode.AcceptEdits);
  await beforeToolUse(options, "Edit", redToBlue);
  await claude.emit(toolResult("t1", true));
  await beforeToolUse(options, "Edit", redToBlue);
  await options.canUseTool!("Edit", redToBlue, { signal: open, toolUseID: "t1", requestId: "q1" });
  await claude.emit(toolResult("t1"));
  assert.deepEqual(claude.events, []);
});

test("Plan changes no file, and Claude cannot leave it (BR-014, TS-040)", async () => {
  const { claude, options } = working(async () => assert.fail("must not ask"));
  await claude.session.setMode(ApprovalMode.Plan);
  const { goesOn, decision } = await beforeToolUse(options, "Edit", redToBlue);
  assert.equal(decision?.permissionDecision, "deny");
  assert.equal(goesOn, undefined);
  assert.ok(options.disallowedTools?.includes("ExitPlanMode") && options.disallowedTools.includes("EnterPlanMode"));
});

test("a command in Plan still needs approval (BR-010, TS-075)", async () => {
  const asked: unknown[] = [];
  const { claude, options } = working(async (action) => (asked.push(action), false));
  await claude.session.setMode(ApprovalMode.Plan);
  const { decision } = await beforeToolUse(options, "Bash", { command: "npm test" });
  assert.deepEqual(asked, [{ kind: ApprovalActionKind.Command, command: "npm test" }]);
  assert.equal(decision?.permissionDecision, "deny");
});

test("switching the mode does not answer a waiting request (BR-016, TS-041)", async () => {
  let answer: (approved: boolean) => void = () => {};
  const { claude, options } = working(() => new Promise((resolve) => (answer = resolve)));
  let settled = false;
  const held = beforeToolUse(options, "Edit", redToBlue).finally(() => (settled = true));
  await claude.session.setMode(ApprovalMode.AcceptEdits);
  await nextTurn();
  assert.equal(settled, false);
  answer(true);
  assert.equal((await held).decision?.permissionDecision, "ask");
  assert.equal((await beforeToolUse(options, "Edit", redToBlue, { tool_use_id: "t2" })).decision, undefined);
});

test("a mode that could not be set does not count (TS-042)", async () => {
  const { claude, options } = working(async () => false);
  claude.failingChange = "mode";
  await assert.rejects(claude.session.setMode(ApprovalMode.AcceptEdits));
  assert.equal((await beforeToolUse(options, "Edit", redToBlue)).decision?.permissionDecision, "deny");
});

test("reports the models that can be chosen and what is really in use (BR-020, BR-021)", async () => {
  const claude = new FakeClaude();
  const levels = [EffortLevel.Low, EffortLevel.Medium, EffortLevel.High];
  const opus = { id: "opus", name: "Opus", description: "Strong", effortLevels: levels };
  const small = { id: "small", name: "Small", description: "Fast", effortLevels: [] };
  assert.deepEqual(await claude.session.readSettings(), { models: [opus, small], model: opus, effort: EffortLevel.High });
  Object.assign(claude.applied, { model: "small", effort: null });
  assert.deepEqual(await claude.session.readSettings(), {
    models: [opus, small],
    model: small,
    autoUnavailable: "Small does not support Auto.",
  });
  claude.applied.model = "unlisted";
  assert.equal((await claude.session.readSettings()).model.name, "unlisted");
});

test("a Claude that had to be restarted gets the same choices before the next prompt (BR-021)", async () => {
  const claude = new FakeClaude();
  await claude.session.setModel("opus");
  await claude.session.setEffort(EffortLevel.Low);
  await claude.session.setMode(ApprovalMode.Plan);
  await claude.end(new Error("It broke"));
  claude.calls.length = 0;
  claude.session.send("p1", "hi");
  assert.deepEqual(claude.prompts, []);
  await claude.settle();
  assert.deepEqual(claude.calls, ["model opus", "effort low", "mode plan"]);
  assert.deepEqual(claude.prompts.map(({ uuid }) => uuid), ["p1"]);
});

const wasBlocked = "Permission for this action was denied by the Claude Code auto mode classifier. Reason: ";
const goOn = ". If you have other tasks that don't depend on this action, continue working on those.";

function denied(id: string, reason: string) {
  const message = wasBlocked + reason + goOn;
  return { type: "system", subtype: "permission_denied", tool_use_id: id, decision_reason_type: "classifier", message };
}

async function inAuto(requestApproval: RequestApproval = async () => assert.fail("must not ask")) {
  const session = working(requestApproval);
  await session.claude.session.setMode(ApprovalMode.Auto);
  session.claude.events.length = 0;
  return session;
}

test("Auto leaves actions to the safety check and shows what ran (BR-037, TS-076)", async () => {
  const { claude, options } = await inAuto();
  assert.deepEqual(claude.calls, ["mode auto"]);
  assert.deepEqual(await beforeToolUse(options, "Edit", redToBlue), { goesOn: undefined, decision: undefined });
  await claude.emit(toolResult("t1"));
  await beforeToolUse(options, "Bash", { command: "echo hi" }, { tool_use_id: "t2" });
  assert.deepEqual(claude.events, [{ kind: AgentEventKind.FileChanged, action: changeOfNotes }]);
  await claude.emit({ ...toolResult("t2"), tool_use_result: { stdout: "hi" } });
  assert.deepEqual(claude.events.slice(1), [
    { kind: AgentEventKind.CommandStarted, commandId: "t2", command: "echo hi" },
    { kind: AgentEventKind.CommandOutput, commandId: "t2", text: "hi" },
    { kind: AgentEventKind.CommandEnded, commandId: "t2", outcome: { kind: CommandOutcomeKind.Exited, exitCode: 0 } },
  ]);
});

test("what the safety check blocks is shown once with its reason, and never as run (BR-037, BR-038, TS-077)", async () => {
  const { claude, options } = await inAuto();
  await beforeToolUse(options, "Bash", { command: "git push --force" });
  await claude.emit(denied("t1", "[Git Destructive] Force push"), toolResult("t1", true));
  await beforeToolUse(options, "Edit", redToBlue, { tool_use_id: "t2" });
  await claude.emit(denied("t2", "[No rule named] No rule came with this block"), toolResult("t2", true));
  await beforeToolUse(options, "Bash", { command: "npm publish" }, { tool_use_id: "t3" });
  await claude.emit(toolResult("t3", true));
  const permission_denials = [
    { tool_name: "Bash", tool_use_id: "t1", tool_input: { command: "git push --force" } },
    { tool_name: "Edit", tool_use_id: "t2", tool_input: redToBlue },
    { tool_name: "Bash", tool_use_id: "t3", tool_input: { command: "npm publish" }, auto_mode_unchecked: "no_verdict" },
  ];
  await claude.emit(result({ permission_denials }));
  assert.deepEqual(claude.events, [
    {
      kind: AgentEventKind.ToolDenied,
      message: "Blocked by the safety check: git push --force\nReason: [Git Destructive] Force push",
    },
    { kind: AgentEventKind.ToolDenied, message: `Blocked by the safety check: ${notes}` },
    { kind: AgentEventKind.ToolDenied, message: "Blocked because the safety check gave no answer: npm publish" },
    { kind: AgentEventKind.TurnEnded },
  ]);
});

test("in Auto, a decision left to the user waits for a card (BR-010, BR-038, TS-078)", async () => {
  const asked: unknown[] = [];
  const { claude, options } = await inAuto(async (action) => (asked.push(action), asked.length === 1));
  const input = { command: "npm install left-pad" };
  assert.equal(options.askWhenAutoModeCannotCheck, true);
  await beforeToolUse(options, "Bash", input);
  const check = () => options.canUseTool!("Bash", input, { signal: open, toolUseID: "t1", requestId: "q1", autoModeUnchecked: true });
  assert.deepEqual(claude.events, []);
  assert.equal((await check())?.behavior, "allow");
  assert.deepEqual(asked, [{ kind: ApprovalActionKind.Command, ...input }]);
  assert.deepEqual(claude.events, [{ kind: AgentEventKind.CommandStarted, commandId: "t1", ...input }]);
  await beforeToolUse(options, "Bash", { command: "npm test" }, { tool_use_id: "t2" });
  const answer = await options.canUseTool!("Bash", { command: "npm test" }, { signal: open, toolUseID: "t2", requestId: "q2" });
  assert.equal(answer?.behavior, "deny");
});

test("rules that always allow a command do not skip the safety check (BR-011, TS-079)", () => {
  const { options } = working(async () => false);
  assert.deepEqual(options.settings, { autoMode: { classifyAllShell: true } });
});

test("asks again as soon as Claude leaves Auto by itself (BR-039)", async () => {
  const { claude, options } = await inAuto(async () => false);
  await claude.emit({ type: "system", subtype: "status", permissionMode: "auto" });
  assert.deepEqual(claude.events, []);
  await claude.emit({ type: "system", subtype: "status", permissionMode: "default" });
  assert.deepEqual(claude.events, [{ kind: AgentEventKind.AutoEnded }]);
  assert.equal((await beforeToolUse(options, "Bash", { command: "ls" })).decision?.permissionDecision, "deny");
});

test("a restarted Claude that refuses Auto asks for everything again (BR-039)", async () => {
  const { claude } = await inAuto(async () => false);
  claude.failingChange = "mode";
  await claude.end(new Error("It broke"));
  claude.session.send("p2", "hi");
  await claude.settle();
  assert.deepEqual(claude.events.at(-1), { kind: AgentEventKind.AutoEnded });
  assert.equal((await beforeToolUse(claude.options[1]!, "Bash", { command: "ls" })).decision?.permissionDecision, "deny");
});

test("Auto counts only if Claude is really in it, and says why it is unavailable (BR-014, TS-080)", async () => {
  const { claude, options } = working(async () => false);
  claude.modeInEffect = "default";
  await assert.rejects(claude.session.setMode(ApprovalMode.Auto));
  assert.equal((await beforeToolUse(options, "Bash", { command: "ls" })).decision?.permissionDecision, "deny");
  assert.equal((await claude.session.readSettings()).autoUnavailable, undefined);
  claude.autoSetting = "disable";
  assert.equal((await claude.session.readSettings()).autoUnavailable, "Auto is turned off in the Claude settings.");
});

test("continues an earlier session in Ask first, with the project setup of the CLI (BR-002, BR-017)", () => {
  const claude = new FakeClaude(undefined, undefined, "s1");
  claude.session.send("p1", "Which number?");
  const [options] = claude.options;
  assert.equal(options?.resume, "s1");
  assert.equal(options?.permissionMode, "default");
  assert.equal(options?.settingSources, undefined);
  assert.deepEqual(options?.systemPrompt, { type: "preset", preset: "claude_code" });
});
