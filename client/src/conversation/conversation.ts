import type { Exchange } from "./exchange.ts";

export interface Conversation {
  exchanges: Exchange[];
  draft: string;
}
