import { MessageType } from "../domain/message/message-type.ts";
import type { ServerMessage } from "../domain/message/server-message.ts";
import { ExchangeStatus } from "./exchange-status.ts";
import type { Exchange } from "./exchange.ts";

export function applyServerMessage(exchanges: Exchange[], message: ServerMessage, now: number): Exchange[] {
  return exchanges.map((exchange) => {
    if (exchange.id !== message.exchangeId) {
      return exchange;
    }
    switch (message.type) {
      case MessageType.ReplyChunk:
        return { ...exchange, reply: exchange.reply + message.text };
      case MessageType.ReplyComplete:
        return { ...exchange, status: ExchangeStatus.Complete, finishedAt: now };
      case MessageType.ApprovalRequest:
      case MessageType.ApprovalResolved:
        return exchange;
      case MessageType.ToolDenied:
        return { ...exchange, reply: message.message, status: ExchangeStatus.Denied, finishedAt: now };
      case MessageType.Error:
        return { ...exchange, reply: message.message, status: ExchangeStatus.Failed, finishedAt: now };
    }
  });
}
