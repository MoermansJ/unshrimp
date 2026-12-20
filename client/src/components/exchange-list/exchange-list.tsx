import { ExchangeItem } from "../exchange-item/exchange-item.tsx";
import type { ExchangeListProps } from "./exchange-list-props.ts";

export function ExchangeList({ exchanges }: ExchangeListProps) {
  return (
    <div className="exchanges">
      {exchanges.map((exchange) => (
        <ExchangeItem key={exchange.id} exchange={exchange} />
      ))}
    </div>
  );
}
