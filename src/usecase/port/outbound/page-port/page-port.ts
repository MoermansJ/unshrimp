import type { ServerMessage } from "../../../../domain/message/server-message.ts";

export interface PagePort {
  send(message: ServerMessage): void;
}
