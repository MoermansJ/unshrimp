import { ExchangeKind } from "./exchange-kind.ts";
import { ExchangeStatus } from "./exchange-status.ts";
import type { Exchange } from "./exchange.ts";

export function hasReachedClaude({ kind, status }: Exchange): boolean {
  return kind === ExchangeKind.Prompt && status !== ExchangeStatus.Queued;
}
