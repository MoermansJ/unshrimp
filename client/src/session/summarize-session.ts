import { ExchangePartKind } from "../conversation/exchange-part-kind.ts";
import { ExchangeStatus } from "../conversation/exchange-status.ts";
import type { Exchange } from "../conversation/exchange.ts";
import { waitingRequests } from "../conversation/waiting-requests.ts";
import { describeRequest } from "./describe-request.ts";
import { SessionStatus } from "./session-status.ts";
import type { SessionSummary } from "./session-summary.ts";

const SESSION_STATUS_BY_EXCHANGE_STATUS: Record<ExchangeStatus, SessionStatus> = {
  [ExchangeStatus.Queued]: SessionStatus.Working,
  [ExchangeStatus.Working]: SessionStatus.Working,
  [ExchangeStatus.Background]: SessionStatus.Working,
  [ExchangeStatus.Complete]: SessionStatus.Done,
  [ExchangeStatus.Stopped]: SessionStatus.Done,
  [ExchangeStatus.Failed]: SessionStatus.Error,
};

const PREVIEWED_KINDS: ReadonlySet<ExchangePartKind> = new Set([
  ExchangePartKind.Text,
  ExchangePartKind.Notice,
  ExchangePartKind.Command,
]);

export function summarizeSession(exchanges: Exchange[], knownTitle?: string): SessionSummary {
  const newest = exchanges.at(0);
  const first = exchanges.at(-1);
  if (newest === undefined || first === undefined) {
    return { title: "New session", status: SessionStatus.Ready, preview: "Send a message to start" };
  }

  const title = knownTitle ?? first.prompt;
  const waiting = exchanges.flatMap(waitingRequests).at(0);
  if (waiting?.kind === ExchangePartKind.Approval) {
    const preview = `${describeRequest(waiting.action)} Waiting for approval`;
    return { title, status: SessionStatus.NeedsYou, preview };
  }
  if (waiting?.kind === ExchangePartKind.Question) {
    return { title, status: SessionStatus.AsksYou, preview: waiting.questions[0].text };
  }

  const active =
    exchanges.findLast((exchange) => exchange.status === ExchangeStatus.Working) ??
    exchanges.find((exchange) => exchange.status !== ExchangeStatus.Background) ??
    newest;
  return {
    title,
    status: SESSION_STATUS_BY_EXCHANGE_STATUS[active.status],
    preview: lastLineOf(active) || active.prompt,
  };
}

function lastLineOf(exchange: Exchange): string | undefined {
  const last = exchange.parts.findLast(({ kind }) => PREVIEWED_KINDS.has(kind));
  if (last?.kind === ExchangePartKind.Command) {
    return `$ ${last.command}`;
  }
  return last && "text" in last ? last.text.trimEnd().split("\n").at(-1) : undefined;
}
