import { MessageType } from "../domain/message/message-type.ts";
import type { ServerMessage } from "../domain/message/server-message.ts";
import { ApprovalStatus } from "./approval-status.ts";
import type { CommandPart } from "./command-part.ts";
import { ExchangePartKind } from "./exchange-part-kind.ts";
import type { ExchangePart } from "./exchange-part.ts";
import { ExchangeStatus } from "./exchange-status.ts";
import type { Exchange } from "./exchange.ts";
import { failExchange } from "./fail-exchange.ts";

export function applyServerMessage(exchanges: Exchange[], message: ServerMessage, now: number): Exchange[] {
  return exchanges.map((exchange) => {
    if (exchange.id !== message.exchangeId) {
      return exchange;
    }
    const { parts } = exchange;
    switch (message.type) {
      case MessageType.ReplyChunk:
        return { ...exchange, parts: appendText(parts, message.text) };
      case MessageType.ReplyComplete:
        return { ...exchange, status: ExchangeStatus.Complete, finishedAt: now };
      case MessageType.ApprovalRequest: {
        const { requestId, action } = message;
        const request = { kind: ExchangePartKind.Approval, requestId, action, status: ApprovalStatus.Waiting } as const;
        return { ...exchange, parts: [...parts, request] };
      }
      case MessageType.ApprovalResolved: {
        const status = message.approved ? ApprovalStatus.Approved : ApprovalStatus.Declined;
        return { ...exchange, parts: parts.map((part) => (isRequest(part, message.requestId) ? { ...part, status } : part)) };
      }
      case MessageType.ToolDenied:
        return { ...exchange, parts: [...parts, { kind: ExchangePartKind.Notice, text: message.message }] };
      case MessageType.InputStarted:
        return { ...exchange, status: ExchangeStatus.Working, startedAt: now };
      case MessageType.ReplyStopped:
        return { ...exchange, status: ExchangeStatus.Stopped, finishedAt: now };
      case MessageType.CommandStarted: {
        const { commandId, command } = message;
        return { ...exchange, parts: [...parts, { kind: ExchangePartKind.Command, commandId, command, output: "" }] };
      }
      case MessageType.CommandOutput:
        return updateCommand(exchange, message.commandId, (part) => ({ ...part, output: part.output + message.text }));
      case MessageType.CommandEnded:
        return updateCommand(exchange, message.commandId, (part) => ({ ...part, outcome: message.outcome }));
      case MessageType.InputTakenBack:
      case MessageType.QuestionRequest:
      case MessageType.QuestionResolved:
      case MessageType.Suggestion:
        return exchange;
      case MessageType.Error:
        return failExchange(exchange, message.message, now);
    }
  });
}

function appendText(parts: ExchangePart[], text: string): ExchangePart[] {
  const last = parts.at(-1);
  if (last?.kind === ExchangePartKind.Text) {
    return [...parts.slice(0, -1), { ...last, text: last.text + text }];
  }
  const start = text.replace(/^\n+/, "");
  return start === "" ? parts : [...parts, { kind: ExchangePartKind.Text, text: start }];
}

function updateCommand(exchange: Exchange, commandId: string, update: (part: CommandPart) => CommandPart): Exchange {
  const parts = exchange.parts.map((part) =>
    part.kind === ExchangePartKind.Command && part.commandId === commandId ? update(part) : part,
  );
  return { ...exchange, parts };
}

function isRequest(part: ExchangePart, requestId: string): boolean {
  return part.kind === ExchangePartKind.Approval && part.requestId === requestId;
}
