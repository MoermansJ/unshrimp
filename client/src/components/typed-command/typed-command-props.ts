import type { Exchange } from "../../conversation/exchange.ts";

export interface TypedCommandProps {
  exchange: Exchange;
  isShared: boolean;
  onStop: (exchangeId: string) => void;
}
