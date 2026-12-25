import { CommandOutcomeKind } from "../domain/command/command-outcome-kind.ts";
import { ApprovalStatus } from "./approval-status.ts";
import { ExchangePartKind } from "./exchange-part-kind.ts";
import type { ExchangePart } from "./exchange-part.ts";
import { ExchangeStatus } from "./exchange-status.ts";
import type { Exchange } from "./exchange.ts";
import { QuestionStatus } from "./question-status.ts";

export function failExchange(exchange: Exchange, reason: string, now: number): Exchange {
  const parts = exchange.parts.map(endPart);
  return {
    ...exchange,
    parts: [...parts, { kind: ExchangePartKind.Notice, text: reason }],
    status: ExchangeStatus.Failed,
    finishedAt: now,
  };
}

function endPart(part: ExchangePart): ExchangePart {
  if (part.kind === ExchangePartKind.Approval && part.status === ApprovalStatus.Waiting) {
    return { ...part, status: ApprovalStatus.Declined };
  }
  if (part.kind === ExchangePartKind.Question && part.status === QuestionStatus.Waiting) {
    return { ...part, status: QuestionStatus.Dismissed };
  }
  if (part.kind === ExchangePartKind.Command && part.outcome === undefined) {
    return { ...part, outcome: { kind: CommandOutcomeKind.Stopped } };
  }
  return part;
}
