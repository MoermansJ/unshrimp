import type { ServerMessage } from "../message/server-message.ts";

export interface PastExchange {
  id: string;
  input: string;
  startedAt: number;
  finishedAt: number;
  messages: ServerMessage[];
}
