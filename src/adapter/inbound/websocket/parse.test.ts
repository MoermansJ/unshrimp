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

test("parses an approval and a decline", () => {
  for (const approved of [true, false]) {
    const msg = parseClientMessage(
      JSON.stringify({ type: MessageType.ApprovalAnswer, requestId: "r1", approved })
    );
    assert.deepEqual(msg, { type: MessageType.ApprovalAnswer, requestId: "r1", approved });
  }
});

test("never reads anything but a real true or false as an answer (BR-010)", () => {
  for (const approved of ["true", 1, null, {}, undefined]) {
    assert.throws(
      () =>
        parseClientMessage(
          JSON.stringify({ type: MessageType.ApprovalAnswer, requestId: "r1", approved })
        ),
      ProtocolError
    );
  }
});

test("rejects an approval answer without a requestId", () => {
  assert.throws(
    () => parseClientMessage(JSON.stringify({ type: MessageType.ApprovalAnswer, approved: true })),
    ProtocolError
  );
});

test("parses a stop and a take back for one exchange", () => {
  for (const type of [MessageType.Stop, MessageType.TakeBack]) {
    assert.deepEqual(parseClientMessage(JSON.stringify({ type, exchangeId: "e1" })), { type, exchangeId: "e1" });
  }
});

test("rejects a stop or a take back that does not say for what", () => {
  for (const type of [MessageType.Stop, MessageType.TakeBack]) {
    for (const exchangeId of [undefined, "", null, 5]) {
      assert.throws(() => parseClientMessage(JSON.stringify({ type, exchangeId })), ProtocolError);
    }
  }
});

test("rejects a message only the server may send", () => {
  assert.throws(
    () =>
      parseClientMessage(
        JSON.stringify({ type: MessageType.ApprovalResolved, exchangeId: "e1", requestId: "r1", approved: true })
      ),
    ProtocolError
  );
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

test("parses the answers to a question, or none when it is dismissed (BR-035)", () => {
  const answer = { type: MessageType.QuestionAnswer, requestId: "r1", answers: ["Blue", "4000"] };
  assert.deepEqual(parseClientMessage(JSON.stringify(answer)), answer);
  const dismissal = { type: MessageType.QuestionAnswer, requestId: "r1" };
  assert.deepEqual(parseClientMessage(JSON.stringify(dismissal)), dismissal);
});

test("rejects answers that are empty or not text", () => {
  for (const answers of [[], [""], ["Blue", 5], "Blue", null]) {
    const raw = JSON.stringify({ type: MessageType.QuestionAnswer, requestId: "r1", answers });
    assert.throws(() => parseClientMessage(raw), ProtocolError);
  }
});

test("parses a typed command and its move to the background", () => {
  const command = { type: MessageType.RunCommand, exchangeId: "e1", command: "npm run dev" };
  assert.deepEqual(parseClientMessage(JSON.stringify(command)), command);
  const move = { type: MessageType.MoveToBackground, exchangeId: "e1" };
  assert.deepEqual(parseClientMessage(JSON.stringify(move)), move);
  assert.throws(() => parseClientMessage(JSON.stringify({ ...command, command: "" })), ProtocolError);
});

test("accepts only modes and effort levels that exist (BR-020)", () => {
  for (const mode of ["ask-first", "accept-edits", "plan", "auto"]) {
    const choice = { type: MessageType.ChooseMode, mode };
    assert.deepEqual(parseClientMessage(JSON.stringify(choice)), choice);
  }
  assert.deepEqual(parseClientMessage(JSON.stringify({ type: MessageType.ChooseEffort })), { type: MessageType.ChooseEffort });
  for (const choice of [
    { type: MessageType.ChooseMode, mode: "bypassPermissions" },
    { type: MessageType.ChooseMode },
    { type: MessageType.ChooseEffort, effort: "huge" },
    { type: MessageType.ChooseModel, model: "" },
  ]) {
    assert.throws(() => parseClientMessage(JSON.stringify(choice)), ProtocolError, JSON.stringify(choice));
  }
});

test("parses opening and leaving a session", () => {
  for (const message of [
    { type: MessageType.OpenSession, sessionId: "s1" },
    { type: MessageType.OpenSession },
    { type: MessageType.LeaveSession },
  ]) {
    assert.deepEqual(parseClientMessage(JSON.stringify(message)), message);
  }
  assert.throws(() => parseClientMessage(JSON.stringify({ type: MessageType.OpenSession, sessionId: "" })), ProtocolError);
});

test("parses looking at stages, a step and the diff of a stage", () => {
  for (const message of [
    { type: MessageType.ShowStages },
    { type: MessageType.ShowStages, feature: "checkout" },
    { type: MessageType.ShowStages, feature: "checkout", stageId: "s2" },
    { type: MessageType.HideStages },
    { type: MessageType.OpenStep, feature: "checkout", stageId: "s2", stepId: "b1" },
    { type: MessageType.OpenStageDiff, feature: "checkout", stageId: "s2" },
  ]) {
    assert.deepEqual(parseClientMessage(JSON.stringify(message)), message);
  }
});

test("rejects a request about stages that does not say for what", () => {
  for (const message of [
    { type: MessageType.ShowStages, feature: "" },
    { type: MessageType.ShowStages, feature: "checkout", stageId: 2 },
    { type: MessageType.OpenStep, feature: "checkout", stageId: "s2" },
    { type: MessageType.OpenStep, stageId: "s2", stepId: "b1" },
    { type: MessageType.OpenStageDiff, feature: "checkout" },
  ]) {
    assert.throws(() => parseClientMessage(JSON.stringify(message)), ProtocolError, JSON.stringify(message));
  }
});
