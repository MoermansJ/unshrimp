import type { ApprovalPart } from "./approval-part.ts";
import type { ApprovalStatus } from "./approval-status.ts";
import { ExchangePartKind } from "./exchange-part-kind.ts";
import type { Exchange } from "./exchange.ts";

export function approvalsWithStatus(exchange: Exchange, status: ApprovalStatus): ApprovalPart[] {
  return exchange.parts.filter(
    (part): part is ApprovalPart => part.kind === ExchangePartKind.Approval && part.status === status,
  );
}
