import type { ExchangeItemProps } from "../../conversation/exchange-item-props.ts";

export function ExchangeItem({ exchange }: ExchangeItemProps) {
  return (
    <div className={exchange.denied ? "exchange denied" : "exchange"}>
      <div className="exchange-prompt">{exchange.prompt}</div>
      <div className="exchange-reply">{exchange.reply}</div>
    </div>
  );
}
