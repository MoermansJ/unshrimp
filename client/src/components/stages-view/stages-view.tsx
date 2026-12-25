import { CONNECTION_LOST } from "../../connection/connection-lost.ts";
import { StageDetailsView } from "../stage-details/stage-details-view.tsx";
import { StageList } from "../stage-list/stage-list.tsx";
import type { StagesViewProps } from "./stages-view-props.ts";

export function StagesView({ stages }: StagesViewProps) {
  const { list, contents, diffs, isLost, choose, openStep, openDiff } = stages;
  const feature = list?.feature;
  const selected = list?.selected;

  return (
    <div className="stages-view">
      {isLost && (
        <p className="stage-note warning" role="alert">
          {CONNECTION_LOST}
        </p>
      )}
      <div className="stages-columns">
        {list ? <StageList list={list} onChoose={choose} /> : <p className="stage-note">Loading…</p>}
        {feature !== undefined && selected && (
          <StageDetailsView
            key={selected.id}
            stage={selected}
            contents={contents}
            diff={diffs[selected.id]}
            onOpenStep={(stepId) => openStep(feature, selected.id, stepId)}
            onOpenDiff={() => openDiff(feature, selected.id)}
          />
        )}
      </div>
    </div>
  );
}
