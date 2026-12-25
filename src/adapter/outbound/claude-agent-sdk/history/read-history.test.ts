import { test } from "node:test";
import assert from "node:assert/strict";
import { readHistory } from "./read-history.ts";
import type { StoredBlock } from "./stored-block.ts";
import type { StoredMessage } from "./stored-message.ts";
import { ApprovalActionKind } from "../../../../domain/approval/approval-action-kind.ts";
import { CommandOutcomeKind } from "../../../../domain/command/command-outcome-kind.ts";
import { MessageType } from "../../../../domain/message/message-type.ts";

let count = 0;

function stored(type: string, content: string | StoredBlock[], more: Partial<StoredMessage> = {}): StoredMessage {
  count += 1;
  const timestamp = new Date(count * 1000).toISOString();
  return { type, uuid: `m${count}`, message: { content }, parent_tool_use_id: null, timestamp, ...more };
}

const user = (content: string | StoredBlock[], more?: Partial<StoredMessage>) => stored("user", content, more);
const says = (text: string) => stored("assistant", [{ type: "text", text }]);
const uses = (id: string, name: string, input: Record<string, unknown>) =>
  stored("assistant", [{ type: "tool_use", id, name, input }]);
const result = (id: string, content: unknown, isError = false) =>
  user([{ type: "tool_result", tool_use_id: id, content, is_error: isError }]);

function read(...messages: StoredMessage[]) {
  return readHistory(messages).map(({ input, messages: shown }) => ({
    input,
    shown: shown.map((message) => Object.fromEntries(Object.entries(message).filter(([field]) => !/Id$/.test(field)))),
  }));
}

const complete = { type: MessageType.ReplyComplete };

test("shows typed commands and prompts in their order (TS-002)", () => {
  assert.deepEqual(
    read(
      user("Remember the number 42"),
      says("Noted."),
      user("<bash-input>echo hello</bash-input>"),
      user("<bash-stdout>hello</bash-stdout><bash-stderr></bash-stderr>"),
    ),
    [
      { input: "Remember the number 42", shown: [{ type: MessageType.ReplyChunk, text: "\n\nNoted." }, complete] },
      {
        input: "!echo hello",
        shown: [
          { type: MessageType.CommandStarted, command: "echo hello" },
          { type: MessageType.CommandOutput, text: "hello" },
          { type: MessageType.CommandEnded, outcome: { kind: CommandOutcomeKind.Exited, exitCode: 0 } },
        ],
      },
    ],
  );
});

test("separates commands that were stored together, with how each one ended", () => {
  const exchanges = read(
    user("<bash-input>one</bash-input>"),
    user(
      "<bash-stdout>1</bash-stdout><bash-stderr>Exit code 3</bash-stderr>\n<bash-input>two</bash-input>\n" +
        "<bash-stdout></bash-stdout><bash-stderr>The user stopped this command.</bash-stderr>\n" +
        "<bash-input>three</bash-input>\n<bash-stdout>3</bash-stdout><bash-stderr>a warning</bash-stderr>\nWhat happened?",
    ),
  );
  assert.deepEqual(exchanges.map(({ input }) => input), ["!one", "!two", "!three", "What happened?"]);
  assert.deepEqual(exchanges.slice(0, 3).map(({ shown }) => shown.at(-1)?.outcome), [
    { kind: CommandOutcomeKind.Exited, exitCode: 3 },
    { kind: CommandOutcomeKind.Stopped },
    { kind: CommandOutcomeKind.Ended },
  ]);
  assert.equal(exchanges[2]?.shown[1]?.text, "3\na warning");
});

test("shows what Claude ran, changed and was not allowed to do", () => {
  const declined = "PreToolUse:Bash hook error: The user declined this action. Stop and wait for the next prompt.";
  const [exchange] = read(
    user("Go"),
    uses("t1", "Bash", { command: "npm test" }),
    result("t1", "Exit code 1\nfailed", true),
    uses("t2", "Write", { file_path: "a.txt", content: "a" }),
    result("t2", "File created successfully at: a.txt"),
    uses("t3", "Read", { file_path: "a.txt" }),
    result("t3", "a"),
    uses("t4", "Bash", { command: "rm a.txt" }),
    result("t4", declined, true),
  );
  assert.deepEqual(exchange?.shown, [
    { type: MessageType.CommandStarted, command: "npm test" },
    { type: MessageType.CommandOutput, text: "failed" },
    { type: MessageType.CommandEnded, outcome: { kind: CommandOutcomeKind.Exited, exitCode: 1 } },
    {
      type: MessageType.FileChanged,
      action: { kind: ApprovalActionKind.FileWrite, path: "a.txt", content: "a", replacesExisting: false },
    },
    { type: MessageType.ApprovalRequest, action: { kind: ApprovalActionKind.Command, command: "rm a.txt" } },
    { type: MessageType.ApprovalResolved, approved: false },
    complete,
  ]);
});

test("shows a stopped reply and the command that was stopped with it", () => {
  const [exchange] = read(
    user("Ping"),
    uses("t1", "Bash", { command: "ping -t localhost" }),
    result("t1", "The user doesn't want to proceed with this tool use.", true),
    user([{ type: "text", text: "[Request interrupted by user for tool use]" }]),
  );
  assert.deepEqual(exchange?.shown.slice(1), [
    { type: MessageType.CommandEnded, outcome: { kind: CommandOutcomeKind.Stopped } },
    { type: MessageType.ReplyStopped },
  ]);
});

test("a command without a result was cut off", () => {
  const [exchange] = read(user("Go"), uses("t1", "Bash", { command: "npm test" }));
  assert.deepEqual(exchange?.shown[1], { type: MessageType.CommandEnded, outcome: { kind: CommandOutcomeKind.Stopped } });
});

test("shows questions with the answers that were given", () => {
  const options = [{ label: "Green", description: "" }, { label: "Blue", description: "" }];
  const questions = ["Which color?", "Which fruits?"].map((question) => ({ question, header: "", options, multiSelect: false }));
  const [exchange] = read(
    user("Ask me"),
    uses("t1", "AskUserQuestion", { questions }),
    result("t1", 'Your questions have been answered: "Which color?"="Blue", "Which fruits?"="Apple, Plum". You can now continue.'),
  );
  assert.deepEqual(exchange?.shown[1], { type: MessageType.QuestionResolved, answers: ["Blue", "Apple, Plum"] });
});

test("leaves out what the user did not type", () => {
  const command = "<command-name>/model</command-name><command-args>sonnet</command-args>";
  assert.deepEqual(
    read(
      user("This session is being continued from a previous conversation that ran out of context."),
      says("Going on."),
      user(command, { isCompletedLocalCommand: true }),
      user("<local-command-stdout>Set model</local-command-stdout>"),
      user("Only for a helper", { parent_tool_use_id: "t9" }),
      user("<command-message>aiup</command-message>\n<command-name>/aiup</command-name>\n<command-args>login</command-args>"),
      user([{ type: "text", text: "Base directory for this skill: C:\\skills" }]),
    ).map(({ input }) => input),
    ["Continued from an earlier part of this session", "/aiup login"],
  );
});

test("keeps the times of each exchange", () => {
  const [exchange] = readHistory([user("a"), says("b"), says("c")]);
  assert.equal(exchange!.finishedAt - exchange!.startedAt, 2000);
});

test("shows what the safety check blocked (BR-037)", () => {
  const blocked = "Permission for this action was denied by the Claude Code auto mode classifier. Reason: [Git Destructive] Force push";
  const [exchange] = read(user("Push"), uses("t1", "Bash", { command: "git push --force" }), result("t1", blocked, true));
  assert.deepEqual(exchange?.shown, [
    { type: MessageType.ToolDenied, message: "Blocked by the safety check: git push --force\nReason: [Git Destructive] Force push" },
    complete,
  ]);
});
