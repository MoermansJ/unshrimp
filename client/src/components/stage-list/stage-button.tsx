import { StageStatus } from "../../domain/stage/stage-status.ts";
import { count } from "../../stages/count.ts";
import { IconName } from "../icon/icon-name.ts";
import { Icon } from "../icon/icon.tsx";
import type { StageButtonProps } from "./stage-button-props.ts";

export function StageButton({ stage, isSelected, onChoose }: StageButtonProps) {
  const { name, isAdHoc, status, needsReviewer, turnCount, violationCount } = stage;
  const isFinished = status === StageStatus.Finished;

  return (
    <button className="stage-button" type="button" aria-current={isSelected} onClick={onChoose}>
      <span className={`stage-node ${status}`}>
        <Icon name={isFinished ? IconName.Check : IconName.Circle} />
      </span>
      <span className="stage-summary">
        <span className="stage-name">
          <span className="cut">{name}</span>
          {isAdHoc && <span className="stage-badge">ad hoc</span>}
          <span className={`stage-state ${needsReviewer ? "needs-you" : status}`}>
            {needsReviewer ? "needs you" : status}
          </span>
        </span>
        <span className="stage-counts">
          <span>{count(turnCount, "turn")}</span>
          {violationCount > 0 && <span className="warning">{count(violationCount, "violation")}</span>}
        </span>
      </span>
    </button>
  );
}
