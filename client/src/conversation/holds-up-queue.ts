import { ExchangeStatus } from "./exchange-status.ts";
import type { Exchange } from "./exchange.ts";

export function holdsUpQueue({ status }: Exchange): boolean {
  return status === ExchangeStatus.Working || status === ExchangeStatus.Queued;
}
