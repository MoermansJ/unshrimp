import type { ApprovalPart } from "../../conversation/approval-part.ts";

export interface ApprovalCardProps {
  request: ApprovalPart;
  hasShortcuts: boolean;
  onAnswer: (requestId: string, approved: boolean) => void;
}
