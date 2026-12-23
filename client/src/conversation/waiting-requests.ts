import { ApprovalStatus } from "./approval-status.ts";
import { ExchangePartKind } from "./exchange-part-kind.ts";
import type { ExchangePart } from "./exchange-part.ts";
import type { Exchange } from "./exchange.ts";
import { QuestionStatus } from "./question-status.ts";
import type { RequestPart } from "./request-part.ts";

export function waitingRequests(exchange: Exchange): RequestPart[] {
  return exchange.parts.filter(isWaiting);
}

function isWaiting(part: ExchangePart): part is RequestPart {
  return (
    (part.kind === ExchangePartKind.Approval && part.status === ApprovalStatus.Waiting) ||
    (part.kind === ExchangePartKind.Question && part.status === QuestionStatus.Waiting)
  );
}
