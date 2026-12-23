import { ApprovalStatus } from "../conversation/approval-status.ts";
import { approvalsWithStatus } from "../conversation/approvals-with-status.ts";
import { ExchangePartKind } from "../conversation/exchange-part-kind.ts";
import { ExchangeStatus } from "../conversation/exchange-status.ts";
import type { Exchange } from "../conversation/exchange.ts";
import { describeRequest } from "./describe-request.ts";
import { SessionStatus } from "./session-status.ts";
import type { SessionSummary } from "./session-summary.ts";

const SESSION_STATUS_BY_EXCHANGE_STATUS: Record<ExchangeStatus, SessionStatus> = {
  [ExchangeStatus.Queued]: SessionStatus.Working,
  [ExchangeStatus.Working]: SessionStatus.Working,
  [ExchangeStatus.Complete]: SessionStatus.Done,
  [ExchangeStatus.Stopped]: SessionStatus.Done,
  [ExchangeStatus.Failed]: SessionStatus.Error,
};

export function summarizeSession(exchanges: Exchange[]): SessionSummary {
  const newest = exchanges.at(0);
  const first = exchanges.at(-1);
  if (newest === undefined || first === undefined) {
    return { title: "New session", status: SessionStatus.Ready, preview: "Send a message to start" };
  }

  const waiting = exchanges.flatMap((exchange) => approvalsWithStatus(exchange, ApprovalStatus.Waiting)).at(0);
  if (waiting) {
    const preview = `${describeRequest(waiting.action)} Waiting for approval`;
    return { title: first.prompt, status: SessionStatus.NeedsYou, preview };
  }

  const active = exchanges.findLast((exchange) => exchange.status === ExchangeStatus.Working) ?? newest;
  return {
    title: first.prompt,
    status: SESSION_STATUS_BY_EXCHANGE_STATUS[active.status],
    preview: lastLineOf(active) || active.prompt,
  };
}

function lastLineOf(exchange: Exchange): string | undefined {
  const last = exchange.parts.findLast((part) => part.kind !== ExchangePartKind.Approval);
  if (last?.kind === ExchangePartKind.Command) {
    return `$ ${last.command}`;
  }
  return last?.text.trimEnd().split("\n").at(-1);
}
