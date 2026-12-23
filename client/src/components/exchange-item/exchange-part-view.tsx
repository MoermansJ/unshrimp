import { ApprovalStatus } from "../../conversation/approval-status.ts";
import { ExchangePartKind } from "../../conversation/exchange-part-kind.ts";
import type { ApprovalPart } from "../../conversation/approval-part.ts";
import { ApprovalActionKind } from "../../domain/approval/approval-action-kind.ts";
import { ActionDetails } from "../action-details/action-details.tsx";
import { actionLabel } from "../action-details/action-label.ts";
import { CommandBlock } from "../command-block/command-block.tsx";
import type { ExchangePartViewProps } from "./exchange-part-view-props.ts";

export function ExchangePartView({ part }: ExchangePartViewProps) {
  switch (part.kind) {
    case ExchangePartKind.Text:
      return <div className="exchange-reply">{part.text}</div>;
    case ExchangePartKind.Notice:
      return <div className="exchange-notice">{part.text}</div>;
    case ExchangePartKind.Command:
      return <CommandBlock part={part} />;
    case ExchangePartKind.Approval:
      return part.status === ApprovalStatus.Waiting || isShownAsCommand(part) ? null : (
        <div className={`settled-action ${part.status}`}>
          <div>
            <span className="settled-label">● {actionLabel(part.action)}</span> · {part.status}
          </div>
          <ActionDetails action={part.action} />
        </div>
      );
  }
}

function isShownAsCommand({ action, status }: ApprovalPart): boolean {
  return action.kind === ApprovalActionKind.Command && status === ApprovalStatus.Approved;
}
