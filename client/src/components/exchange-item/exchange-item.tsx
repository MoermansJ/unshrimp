import { ApprovalStatus } from "../../conversation/approval-status.ts";
import { approvalsWithStatus } from "../../conversation/approvals-with-status.ts";
import type { ExchangeItemProps } from "../../conversation/exchange-item-props.ts";
import { ExchangeStatus } from "../../conversation/exchange-status.ts";
import { ExchangePartView } from "./exchange-part-view.tsx";
import { formatDuration } from "./format-duration.ts";

export function ExchangeItem({ exchange }: ExchangeItemProps) {
  const { prompt, parts, status, startedAt, finishedAt } = exchange;
  const isWaiting = approvalsWithStatus(exchange, ApprovalStatus.Waiting).length > 0;
  const wasDeclined = approvalsWithStatus(exchange, ApprovalStatus.Declined).length > 0;

  return (
    <article className={`exchange ${status}`} aria-busy={status === ExchangeStatus.Working}>
      <div className="entry">
        {parts.map((part, index) => (
          <ExchangePartView key={`${index}-${part.kind}`} part={part} />
        ))}
        {status === ExchangeStatus.Working && !isWaiting && <div className="exchange-meta working">Working…</div>}
        {status === ExchangeStatus.Working && isWaiting && <div className="exchange-meta">Waiting for your approval</div>}
        {status === ExchangeStatus.Complete && finishedAt !== undefined && (
          <div className="exchange-meta">
            {wasDeclined ? "Stopped because you declined" : `Worked for ${formatDuration(finishedAt - startedAt)} · done`}
            {wasDeclined ? " · " : " "}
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
