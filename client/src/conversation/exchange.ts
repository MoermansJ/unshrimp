import type { ExchangePart } from "./exchange-part.ts";
import type { ExchangeStatus } from "./exchange-status.ts";

export interface Exchange {
  id: string;
  prompt: string;
  parts: ExchangePart[];
  status: ExchangeStatus;
  startedAt: number;
  finishedAt?: number;
}
