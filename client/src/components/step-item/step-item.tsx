import { useEffect, useEffectEvent, useState } from "react";
import { StepKind } from "../../domain/stage/step/step-kind.ts";
import { summarizeStep } from "../../stages/summarize-step.ts";
import { IconName } from "../icon/icon-name.ts";
import { Icon } from "../icon/icon.tsx";
import { LineCounts } from "../numbered-diff/line-counts.tsx";
import { StepContentView } from "./step-content-view.tsx";
import type { StepItemProps } from "./step-item-props.ts";

export function StepItem({ step, content, onOpen }: StepItemProps) {
  const [isOpen, setIsOpen] = useState(false);
  const { name, subject, isHook, canOpen, result } = summarizeStep(step);
  const version = JSON.stringify(step);
  const load = useEffectEvent(() => onOpen(step.id));

  useEffect(() => {
    if (isOpen) {
      load();
    }
  }, [isOpen, version]);

  const summary = (
    <>
      <span className="step-name">{name}</span>
      {isHook && <span className="stage-badge">hook</span>}
      {step.kind === StepKind.Hook && step.exitCode !== undefined && (
        <span className={`step-exit ${step.exitCode === 0 ? "good" : "bad"}`}>exit {step.exitCode}</span>
      )}
      <span className="step-subject cut" title={subject}>
        {subject}
      </span>
      {result && <span className={`step-result ${result.tone}`}>{result.text}</span>}
      {step.kind === StepKind.FileChange && canOpen && <LineCounts added={step.added} removed={step.removed} />}
    </>
  );

  return (
    <div className="step">
      {canOpen ? (
        <button className="step-head" type="button" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
          <Icon name={isOpen ? IconName.Open : IconName.Closed} />
          {summary}
        </button>
      ) : (
        <div className="step-head">{summary}</div>
      )}
      {isOpen && canOpen && (
        <StepContentView content={content} command={step.kind === StepKind.Command ? step.command : undefined} />
      )}
    </div>
  );
}
