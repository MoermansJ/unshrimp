import { ProtocolError } from "../../../domain/error/protocol-error.ts";
import { MessageType } from "../../../domain/message/message-type.ts";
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

export function parseClientMessage(raw: string): ClientMessage {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new ProtocolError("message is not valid JSON");
  }
  const record = asRecord(data);

  switch (record.type) {
    case MessageType.Prompt:
      return {
        type: MessageType.Prompt,
        exchangeId: requireString(record, "exchangeId"),
        text: requireString(record, "text"),
      };
    case MessageType.ApprovalAnswer:
      return {
        type: MessageType.ApprovalAnswer,
        requestId: requireString(record, "requestId"),
        approved: requireBoolean(record, "approved"),
      };
    case MessageType.Stop:
      return { type: MessageType.Stop, exchangeId: requireString(record, "exchangeId") };
    case MessageType.TakeBack:
      return { type: MessageType.TakeBack, exchangeId: requireString(record, "exchangeId") };
    default:
      throw new ProtocolError(`unknown message type: ${String(record.type)}`);
  }
}
