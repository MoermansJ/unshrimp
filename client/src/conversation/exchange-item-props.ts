import type { Exchange } from "./exchange.ts";

export interface ExchangeItemProps {
  exchange: Exchange;
  onTakeBack: (exchangeId: string) => void;
}
