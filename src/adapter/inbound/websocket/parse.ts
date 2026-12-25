import { ProtocolError } from "../../../domain/error/protocol-error.ts";
import { MessageType } from "../../../domain/message/message-type.ts";
import { ApprovalMode } from "../../../domain/settings/approval-mode.ts";
import { EffortLevel } from "../../../domain/settings/effort-level.ts";
import type { ClientMessage } from "../../../domain/message/client-message.ts";

function asRecord(data: unknown): Record<string, unknown> {
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    throw new ProtocolError("message must be a JSON object");
  }
  return data as Record<string, unknown>;
}

function requireString(record: Record<string, unknown>, field: string): string {
  const value = record[field];
  if (typeof value !== "string" || value.length === 0) {
    throw new ProtocolError(`${field} must be a non-empty string`);
  }
  return value;
}

function requireBoolean(record: Record<string, unknown>, field: string): boolean {
  const value = record[field];
  if (typeof value !== "boolean") {
    throw new ProtocolError(`${field} must be true or false`);
  }
  return value;
}

function requireOneOf<Value>(record: Record<string, unknown>, field: string, values: Value[]): Value {
  const value = values.find((each) => each === record[field]);
  if (value === undefined) {
    throw new ProtocolError(`${field} must be one of: ${values.join(", ")}`);
  }
  return value;
}

function requireStrings(record: Record<string, unknown>, field: string): string[] {
  const values = record[field];
  if (!Array.isArray(values) || values.length === 0 || !values.every((value) => typeof value === "string" && value)) {
    throw new ProtocolError(`${field} must be a list of non-empty strings`);
  }
  return values;
}

export function parseClientMessage(raw: string): ClientMessage {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new ProtocolError("message is not valid JSON");
  }
  const record = asRecord(data);

  switch (record.type) {
    case MessageType.OpenSession:
      return {
        type: MessageType.OpenSession,
        ...(record.sessionId === undefined ? {} : { sessionId: requireString(record, "sessionId") }),
      };
    case MessageType.LeaveSession:
      return { type: MessageType.LeaveSession };
    case MessageType.ShowStages:
      return {
        type: MessageType.ShowStages,
        ...(record.feature === undefined ? {} : { feature: requireString(record, "feature") }),
        ...(record.stageId === undefined ? {} : { stageId: requireString(record, "stageId") }),
      };
    case MessageType.HideStages:
      return { type: MessageType.HideStages };
    case MessageType.OpenStep:
      return {
        type: MessageType.OpenStep,
        feature: requireString(record, "feature"),
        stageId: requireString(record, "stageId"),
        stepId: requireString(record, "stepId"),
      };
    case MessageType.OpenStageDiff:
      return {
        type: MessageType.OpenStageDiff,
        feature: requireString(record, "feature"),
        stageId: requireString(record, "stageId"),
      };
    case MessageType.Prompt:
      return {
        type: MessageType.Prompt,
        exchangeId: requireString(record, "exchangeId"),
        text: requireString(record, "text"),
      };
    case MessageType.RunCommand:
      return {
        type: MessageType.RunCommand,
        exchangeId: requireString(record, "exchangeId"),
        command: requireString(record, "command"),
      };
    case MessageType.MoveToBackground:
      return { type: MessageType.MoveToBackground, exchangeId: requireString(record, "exchangeId") };
    case MessageType.ApprovalAnswer:
      return {
        type: MessageType.ApprovalAnswer,
        requestId: requireString(record, "requestId"),
        approved: requireBoolean(record, "approved"),
      };
    case MessageType.QuestionAnswer:
      return {
        type: MessageType.QuestionAnswer,
        requestId: requireString(record, "requestId"),
        ...(record.answers === undefined ? {} : { answers: requireStrings(record, "answers") }),
      };
    case MessageType.ChooseMode:
      return { type: MessageType.ChooseMode, mode: requireOneOf(record, "mode", Object.values(ApprovalMode)) };
    case MessageType.ChooseModel:
      return { type: MessageType.ChooseModel, ...(record.model === undefined ? {} : { model: requireString(record, "model") }) };
    case MessageType.ChooseEffort:
      return {
        type: MessageType.ChooseEffort,
        ...(record.effort === undefined ? {} : { effort: requireOneOf(record, "effort", Object.values(EffortLevel)) }),
      };
    case MessageType.Stop:
      return { type: MessageType.Stop, exchangeId: requireString(record, "exchangeId") };
    case MessageType.TakeBack:
      return { type: MessageType.TakeBack, exchangeId: requireString(record, "exchangeId") };
    default:
      throw new ProtocolError(`unknown message type: ${String(record.type)}`);
  }
}
