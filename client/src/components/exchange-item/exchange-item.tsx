import type { ExchangeItemProps } from "../../conversation/exchange-item-props.ts";
import { ExchangeStatus } from "../../conversation/exchange-status.ts";
import { ExchangeMeta } from "./exchange-meta.tsx";
import { ExchangePartView } from "./exchange-part-view.tsx";

export function ExchangeItem({ exchange, onTakeBack }: ExchangeItemProps) {
  const { id, prompt, parts, status } = exchange;
  const isQueued = status === ExchangeStatus.Queued;

  return (
    <article className={`exchange ${status}`} aria-busy={status === ExchangeStatus.Working}>
      {!isQueued && (
        <div className="entry">
          {parts.map((part, index) => (
            <ExchangePartView key={`${index}-${part.kind}`} part={part} />
          ))}
          <ExchangeMeta exchange={exchange} />
        </div>
      )}
      <div className="entry exchange-prompt">
        <span className="prompt-mark" aria-hidden="true">
          ›
        </span>
        <span className="exchange-prompt-text">{prompt}</span>
        {isQueued && (
          <span className="queued-controls">
            <span>queued</span>
            <button className="small-button" type="button" onClick={() => onTakeBack(id)}>
              Take back
            </button>
          </span>
        )}
      </div>
    </article>
  );
}
