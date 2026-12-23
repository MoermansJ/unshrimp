import type { ExchangeKind } from "./exchange-kind.ts";
import type { ExchangePart } from "./exchange-part.ts";
import type { ExchangeStatus } from "./exchange-status.ts";

export interface Exchange {
  id: string;
  kind: ExchangeKind;
  prompt: string;
  parts: ExchangePart[];
  status: ExchangeStatus;
  startedAt: number;
  finishedAt?: number;
}
