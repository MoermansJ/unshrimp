import { ApprovalStatus } from "../../conversation/approval-status.ts";
import { ExchangePartKind } from "../../conversation/exchange-part-kind.ts";
import { ActionDetails } from "../action-details/action-details.tsx";
import { actionLabel } from "../action-details/action-label.ts";
import type { ExchangePartViewProps } from "./exchange-part-view-props.ts";

export function ExchangePartView({ part }: ExchangePartViewProps) {
  switch (part.kind) {
    case ExchangePartKind.Text:
      return <div className="exchange-reply">{part.text}</div>;
    case ExchangePartKind.Notice:
      return <div className="exchange-notice">{part.text}</div>;
    case ExchangePartKind.Approval:
      return part.status === ApprovalStatus.Waiting ? null : (
        <div className={`settled-action ${part.status}`}>
          <div>
            <span className="settled-label">● {actionLabel(part.action)}</span> · {part.status}
          </div>
          <ActionDetails action={part.action} />
        </div>
      );
  }
}
