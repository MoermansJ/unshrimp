import { ProtocolError } from "../../../domain/error/protocol-error.ts";
import { MessageType } from "../../../domain/message/message-type.ts";
import type { ClientMessage } from "../../../domain/message/prompt-message.ts";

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

export function parseClientMessage(raw: string): ClientMessage {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new ProtocolError("message is not valid JSON");
  }
  const record = asRecord(data);

  if (record.type !== MessageType.Prompt) {
    throw new ProtocolError(`unknown message type: ${String(record.type)}`);
  }

  return {
    type: MessageType.Prompt,
    exchangeId: requireString(record, "exchangeId"),
    text: requireString(record, "text"),
  };
}
