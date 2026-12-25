import { ExchangeStatus } from "./exchange-status.ts";
import type { Exchange } from "./exchange.ts";

export function isUnfinished({ status }: Exchange): boolean {
  return status === ExchangeStatus.Working || status === ExchangeStatus.Queued || status === ExchangeStatus.Background;
}
