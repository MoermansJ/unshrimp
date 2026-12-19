import type { ServerMessage } from "../../../domain/message/server-message.ts";

export function encodeServerMessage(message: ServerMessage): string {
  return JSON.stringify(message);
}
