import type { ServerMessage } from "../domain/message/server-message.ts";

export type ExchangeMessage = Extract<ServerMessage, { exchangeId: string }>;
