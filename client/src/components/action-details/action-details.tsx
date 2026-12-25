import { ApprovalActionKind } from "../../domain/approval/approval-action-kind.ts";
import type { ActionDetailsProps } from "./action-details-props.ts";
import { DiffLines } from "./diff-lines.tsx";

export function ActionDetails({ action }: ActionDetailsProps) {
  switch (action.kind) {
    case ApprovalActionKind.Command:
      return (
        <>
          <div className="action-code" tabIndex={0}>
            <span className="action-mark">$ </span>
            {action.command}
          </div>
          {action.description && <div className="action-note">{action.description}</div>}
        </>
      );
    case ApprovalActionKind.FileEdit:
      return (
        <>
          <div className="action-path">{action.path}</div>
          <div className="action-code" tabIndex={0}>
            <DiffLines text={action.before} added={false} />
            <DiffLines text={action.after} added />
          </div>
          {action.everyOccurrence && <div className="action-note warning">Changes every place where this text occurs.</div>}
        </>
      );
    case ApprovalActionKind.FileWrite:
      return (
        <>
          <div className="action-path">{action.path}</div>
          <div className="action-code" tabIndex={0}>
            {action.content === "" ? <span className="action-mark">(empty file)</span> : <DiffLines text={action.content} added />}
          </div>
          {action.replacesExisting && <div className="action-note warning">Replaces everything in the existing file.</div>}
        </>
      );
    case ApprovalActionKind.Other:
      return (
        <div className="action-code" tabIndex={0}>
          {action.input}
        </div>
      );
  }
}
