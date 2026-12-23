import { useEffect, useRef, useState } from "react";
import { ApprovalCard } from "../approval-card/approval-card.tsx";
import { ExchangeItem } from "../exchange-item/exchange-item.tsx";
import { attachMessageSnapping } from "../../scrolling/attach-message-snapping.ts";
import type { MessageSnapping } from "../../scrolling/message-snapping.ts";
import type { ExchangeListProps } from "./exchange-list-props.ts";

const SCROLLED_AWAY_PX = 80;

export function ExchangeList({ exchanges, waiting, onTakeBack, onAnswer }: ExchangeListProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const snappingRef = useRef<MessageSnapping>(null);
  const [scrolledAway, setScrolledAway] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);
  useEffect(() => {
    if (listRef.current === null) {
      return;
    }
    const snapping = attachMessageSnapping(listRef.current, setIsFollowing);
    snappingRef.current = snapping;
    return snapping.detach;
  }, []);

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
          <ExchangeItem key={exchange.id} exchange={exchange} onTakeBack={onTakeBack} />
        ))}
      </div>
      {scrolledAway && !isFollowing && (
        <button className="jump-to-newest" type="button" onClick={() => snappingRef.current?.jumpToNewest()}>
          <span aria-hidden="true">↑</span> Jump to newest
        </button>
      )}
    </div>
  );
}
