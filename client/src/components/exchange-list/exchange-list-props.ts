import type { ApprovalPart } from "../../conversation/approval-part.ts";
import type { Exchange } from "../../conversation/exchange.ts";

export interface ExchangeListProps {
  exchanges: Exchange[];
  waiting: ApprovalPart[];
  onAnswer: (requestId: string, approved: boolean) => void;
}
