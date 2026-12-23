import { ApprovalStatus } from "./approval-status.ts";
import { ExchangePartKind } from "./exchange-part-kind.ts";
import type { ExchangePart } from "./exchange-part.ts";
import { ExchangeStatus } from "./exchange-status.ts";
import type { Exchange } from "./exchange.ts";

export function failExchange(exchange: Exchange, reason: string, now: number): Exchange {
  const parts = exchange.parts.map(declineIfWaiting);
  return {
    ...exchange,
    parts: [...parts, { kind: ExchangePartKind.Notice, text: reason }],
    status: ExchangeStatus.Failed,
    finishedAt: now,
  };
}

function declineIfWaiting(part: ExchangePart): ExchangePart {
  return part.kind === ExchangePartKind.Approval && part.status === ApprovalStatus.Waiting
    ? { ...part, status: ApprovalStatus.Declined }
    : part;
}
