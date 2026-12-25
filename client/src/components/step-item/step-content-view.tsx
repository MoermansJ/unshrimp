import { StepContentKind } from "../../domain/stage/step/step-content-kind.ts";
import { NumberedDiff } from "../numbered-diff/numbered-diff.tsx";
import type { StepContentViewProps } from "./step-content-view-props.ts";
import { StepLog } from "./step-log.tsx";

export function StepContentView({ content, command }: StepContentViewProps) {
  if (content?.kind === StepContentKind.Diff) {
    return <NumberedDiff hunks={content.hunks} />;
  }
  return (
    <div className="step-log">
      {command !== undefined && (
        <div className="step-command">
          <span className="action-mark">$ </span>
          {command}
        </div>
      )}
      {content === undefined && <span className="action-mark">Loading…</span>}
      {content?.kind === StepContentKind.Unavailable && <span className="action-mark">The log is not available.</span>}
      {content?.kind === StepContentKind.Log && <StepLog text={content.text} />}
    </div>
  );
}
