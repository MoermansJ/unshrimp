import { ApprovalStatus } from "../../conversation/approval-status.ts";
import { approvalsWithStatus } from "../../conversation/approvals-with-status.ts";
import { ExchangeStatus } from "../../conversation/exchange-status.ts";
import type { ExchangeMetaProps } from "./exchange-meta-props.ts";
import { formatDuration } from "./format-duration.ts";

export function ExchangeMeta({ exchange }: ExchangeMetaProps) {
  const { status, startedAt, finishedAt = startedAt } = exchange;
  const duration = formatDuration(finishedAt - startedAt);
  const time = new Date(finishedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  switch (status) {
    case ExchangeStatus.Working:
      return approvalsWithStatus(exchange, ApprovalStatus.Waiting).length > 0 ? (
        <div className="exchange-meta">Waiting for your approval</div>
      ) : (
        <div className="exchange-meta working">Working…</div>
      );
    case ExchangeStatus.Complete:
      return approvalsWithStatus(exchange, ApprovalStatus.Declined).length > 0 ? (
        <div className="exchange-meta">Stopped because you declined · {time}</div>
      ) : (
        <div className="exchange-meta">
          Worked for {duration} · done {time}
        </div>
      );
    case ExchangeStatus.Stopped:
      return (
        <div className="exchange-meta">
          Stopped after {duration} · {time}
        </div>
      );
    case ExchangeStatus.Queued:
    case ExchangeStatus.Failed:
      return null;
  }
}
