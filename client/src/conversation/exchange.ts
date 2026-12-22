import type { ExchangeStatus } from "./exchange-status.ts";

export interface Exchange {
  id: string;
  prompt: string;
  reply: string;
  status: ExchangeStatus;
  startedAt: number;
  finishedAt?: number;
}
