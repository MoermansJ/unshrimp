import { ExchangeStatus } from "../conversation/exchange-status.ts";
import type { Exchange } from "../conversation/exchange.ts";
import { SessionStatus } from "./session-status.ts";
import type { SessionSummary } from "./session-summary.ts";

const SESSION_STATUS_BY_EXCHANGE_STATUS: Record<ExchangeStatus, SessionStatus> = {
  [ExchangeStatus.Working]: SessionStatus.Working,
  [ExchangeStatus.Complete]: SessionStatus.Done,
  [ExchangeStatus.Denied]: SessionStatus.Done,
  [ExchangeStatus.Failed]: SessionStatus.Error,
};

export function summarizeSession(exchanges: Exchange[]): SessionSummary {
  const newest = exchanges.at(0);
  const first = exchanges.at(-1);
  if (newest === undefined || first === undefined) {
    return { title: "New session", status: SessionStatus.Ready, preview: "Send a message to start" };
  }

  const active = exchanges.find((exchange) => exchange.status === ExchangeStatus.Working) ?? newest;
  const lastLine = active.reply.trimEnd().split("\n").at(-1);
  return {
    title: first.prompt,
    status: SESSION_STATUS_BY_EXCHANGE_STATUS[active.status],
    preview: lastLine || active.prompt,
  };
}
