import { ApprovalStatus } from "../../conversation/approval-status.ts";
import { ExchangePartKind } from "../../conversation/exchange-part-kind.ts";
import type { ApprovalPart } from "../../conversation/approval-part.ts";
import { ApprovalActionKind } from "../../domain/approval/approval-action-kind.ts";
import { QuestionStatus } from "../../conversation/question-status.ts";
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
    case ExchangePartKind.Question:
      return part.status === QuestionStatus.Waiting ? null : (
        <div className={`settled-action ${part.status}`}>
          <div>
            <span className="settled-label">● Question</span> · {part.status}
          </div>
          {part.questions.map(({ text }, index) => (
            <div key={text}>
              <div>{text}</div>
              {part.answers[index] && <div className="given-answer">{part.answers[index]}</div>}
            </div>
          ))}
        </div>
      );
    case ExchangePartKind.FileChange:
      return (
        <div className="settled-action">
          <div>
            <span className="settled-label">● {actionLabel(part.action)}</span>
          </div>
          <ActionDetails action={part.action} />
        </div>
      );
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
