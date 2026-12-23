import { ActionDetails } from "../action-details/action-details.tsx";
import { actionLabel } from "../action-details/action-label.ts";
import type { ApprovalCardProps } from "./approval-card-props.ts";

export function ApprovalCard({ request, hasShortcuts, onAnswer }: ApprovalCardProps) {
  const { requestId, action } = request;

  return (
    <section className="approval-card" aria-label="Approval request">
      <h2 className="approval-heading">Waiting for your approval · {actionLabel(action)}</h2>
      <ActionDetails action={action} />
      <div className="approval-buttons" onMouseDown={(event) => event.preventDefault()}>
        <button className="approval-button approve" type="button" onClick={() => onAnswer(requestId, true)}>
          Approve {hasShortcuts && <kbd>Ctrl+↵</kbd>}
        </button>
        <button className="approval-button" type="button" onClick={() => onAnswer(requestId, false)}>
          Decline {hasShortcuts && <kbd>Esc</kbd>}
        </button>
      </div>
    </section>
  );
}
