import { ExchangeStatus } from "../../conversation/exchange-status.ts";
import type { ExchangeItemProps } from "../../conversation/exchange-item-props.ts";
import { formatDuration } from "./format-duration.ts";

export function ExchangeItem({ exchange }: ExchangeItemProps) {
  const { prompt, reply, status, startedAt, finishedAt } = exchange;

  return (
    <article className={`exchange ${status}`}>
      <div className="entry">
        {reply !== "" && <div className="exchange-reply">{reply}</div>}
        {status === ExchangeStatus.Working && <div className="exchange-meta working">Working…</div>}
        {status === ExchangeStatus.Complete && finishedAt !== undefined && (
          <div className="exchange-meta">
            Worked for {formatDuration(finishedAt - startedAt)} · done{" "}
            {new Date(finishedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </div>
        )}
      </div>
      <div className="entry exchange-prompt">
        <span className="prompt-mark" aria-hidden="true">
          ›
        </span>
        <span>{prompt}</span>
      </div>
    </article>
  );
}
