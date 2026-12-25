import { ApprovalStatus } from "../../conversation/approval-status.ts";
import { ExchangePartKind } from "../../conversation/exchange-part-kind.ts";
import { ExchangeStatus } from "../../conversation/exchange-status.ts";
import type { Exchange } from "../../conversation/exchange.ts";
import { QuestionStatus } from "../../conversation/question-status.ts";
import { waitingRequests } from "../../conversation/waiting-requests.ts";
import type { ExchangeMetaProps } from "./exchange-meta-props.ts";
import { formatDuration } from "./format-duration.ts";
import type { WorkingMetaProps } from "./working-meta-props.ts";

export function ExchangeMeta({ exchange }: ExchangeMetaProps) {
  const { status, startedAt, finishedAt = startedAt } = exchange;
  const duration = formatDuration(finishedAt - startedAt);
  const time = new Date(finishedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  switch (status) {
    case ExchangeStatus.Working:
      return <WorkingMeta request={waitingRequests(exchange)[0]} />;
    case ExchangeStatus.Complete:
      return refusalOf(exchange) ? (
        <div className="exchange-meta">
          Stopped because you {refusalOf(exchange)} · {time}
        </div>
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

function WorkingMeta({ request }: WorkingMetaProps) {
  if (request === undefined) {
    return <div className="exchange-meta working">Working…</div>;
  }
  const isApproval = request.kind === ExchangePartKind.Approval;
  return <div className="exchange-meta">Waiting for your {isApproval ? "approval" : "answer"}</div>;
}

function refusalOf({ parts }: Exchange): string | undefined {
  if (parts.some((part) => part.kind === ExchangePartKind.Question && part.status === QuestionStatus.Dismissed)) {
    return "dismissed the question";
  }
  const isDeclined = parts.some((part) => part.kind === ExchangePartKind.Approval && part.status === ApprovalStatus.Declined);
  return isDeclined ? "declined" : undefined;
}
