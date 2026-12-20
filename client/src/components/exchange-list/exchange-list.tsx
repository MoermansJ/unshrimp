import type { Exchange } from "../../conversation/exchange.ts";
import { ExchangeItem } from "../exchange-item/exchange-item.tsx";

interface ExchangeListProps {
  exchanges: Exchange[];
}

export function ExchangeList({ exchanges }: ExchangeListProps) {
  return (
    <div className="exchanges">
      {exchanges.map((exchange) => (
        <ExchangeItem key={exchange.id} exchange={exchange} />
      ))}
    </div>
  );
}
