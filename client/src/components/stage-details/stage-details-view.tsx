import { useEffect, useEffectEvent, useState } from "react";
import { StageDiffView } from "../stage-diff-view/stage-diff-view.tsx";
import { TurnList } from "../turn-list/turn-list.tsx";
import type { StageDetailsViewProps } from "./stage-details-view-props.ts";
import { StageHeader } from "./stage-header.tsx";

export function StageDetailsView({ stage, contents, diff, onOpenStep, onOpenDiff }: StageDetailsViewProps) {
  const [isDiffShown, setIsDiffShown] = useState(false);
  const loadDiff = useEffectEvent(onOpenDiff);

  useEffect(() => {
    if (isDiffShown) {
      loadDiff();
    }
  }, [isDiffShown, stage]);

  return (
    <section className="stage-details" aria-label="Stage details">
      <StageHeader stage={stage} isDiffShown={isDiffShown} onToggleDiff={() => setIsDiffShown(!isDiffShown)} />
      <div
        className="stage-scroll"
        role="region"
        aria-label={isDiffShown ? "Everything that changed" : "Turns, first to last"}
        tabIndex={0}
      >
        <div hidden={isDiffShown}>
          <TurnList entries={stage.entries} contents={contents} onOpenStep={onOpenStep} />
        </div>
        {isDiffShown && <StageDiffView diff={diff} />}
      </div>
    </section>
  );
}
