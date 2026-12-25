import { count } from "../../stages/count.ts";
import { IconName } from "../icon/icon-name.ts";
import { Icon } from "../icon/icon.tsx";
import { StepItem } from "../step-item/step-item.tsx";
import type { TurnItemProps } from "./turn-item-props.ts";

export function TurnItem({ turn, number, isOpen, contents, onToggle, onOpenStep }: TurnItemProps) {
  const { title, message, continuesMessage, steps, violationCount, request, isWaiting, isInterrupted } = turn;

  return (
    <li className="turn">
      <button className="turn-head" type="button" aria-expanded={isOpen} onClick={onToggle}>
        <span className="turn-number">{number}</span>
        <span className="turn-title cut" title={title}>
          {title}
        </span>
        <span className="turn-facts">
          {violationCount > 0 && <span className="warning">{count(violationCount, "violation")}</span>}
          <span>{count(steps.length, "step")}</span>
          {isWaiting && <span className="needs-you">waiting for you</span>}
        </span>
        <Icon name={isOpen ? IconName.Open : IconName.Closed} />
      </button>
      {isOpen && (
        <div className="turn-body">
          <div className="turn-message">
            <span className="turn-label">You</span>
            <span className="turn-text">
              {message}
              {continuesMessage && <span className="turn-label"> (same message, the agent carried on)</span>}
            </span>
          </div>
          {steps.map((step) => (
            <StepItem key={step.id} step={step} content={contents[step.id]} onOpen={onOpenStep} />
          ))}
          {isInterrupted && <p className="stage-note warning">You interrupted this turn.</p>}
          {request !== undefined && (
            <div className={`turn-request ${isWaiting ? "waiting" : ""}`}>
              <span className="turn-label">Asks you</span>
              <span className="turn-text">{request}</span>
            </div>
          )}
        </div>
      )}
    </li>
  );
}
