import { useRef, useState } from "react";
import { ApprovalCard } from "../approval-card/approval-card.tsx";
import { ExchangeItem } from "../exchange-item/exchange-item.tsx";
import type { ExchangeListProps } from "./exchange-list-props.ts";

const SCROLLED_AWAY_PX = 80;

export function ExchangeList({ exchanges, waiting, onAnswer }: ExchangeListProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const [scrolledAway, setScrolledAway] = useState(false);

  return (
    <div className="exchanges-frame">
      <div
        ref={listRef}
        className="exchanges"
        role="log"
        aria-label="Conversation, newest first"
        tabIndex={0}
        onScroll={(event) => setScrolledAway(event.currentTarget.scrollTop > SCROLLED_AWAY_PX)}
      >
        {waiting.map((request, index) => (
          <ApprovalCard key={request.requestId} request={request} hasShortcuts={index === 0} onAnswer={onAnswer} />
        ))}
        {exchanges.map((exchange) => (
          <ExchangeItem key={exchange.id} exchange={exchange} />
        ))}
      </div>
      {scrolledAway && (
        <button className="jump-to-newest" type="button" onClick={() => listRef.current?.scrollTo({ top: 0 })}>
          <span aria-hidden="true">↑</span> Jump to newest
        </button>
      )}
    </div>
  );
}
