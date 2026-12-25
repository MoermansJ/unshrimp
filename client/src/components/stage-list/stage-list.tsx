import { useState } from "react";
import { StageStatus } from "../../domain/stage/stage-status.ts";
import { count } from "../../stages/count.ts";
import { Picker } from "../picker/picker.tsx";
import { StageButton } from "./stage-button.tsx";
import type { StageListProps } from "./stage-list-props.ts";

export function StageList({ list, onChoose }: StageListProps) {
  const { features, feature, stages, selected, unreadableRecords } = list;
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const doneCount = stages.filter(({ status }) => status === StageStatus.Finished).length;

  return (
    <section className="stage-list" aria-label="Stages">
      {feature !== undefined && (
        <div className="stage-list-head">
          {features.length > 1 ? (
            <h2>
              <Picker
                name="Feature"
                value={feature}
                options={features.map((label) => ({ label }))}
                current={features.indexOf(feature)}
                isOpen={isMenuOpen}
                onOpenChange={setIsMenuOpen}
                onChoose={(index) => onChoose(features[index])}
              />
            </h2>
          ) : (
            <h2>{feature}</h2>
          )}
          <div className="stage-count">
            {count(doneCount, "stage")} done, {stages.length - doneCount} ongoing
          </div>
        </div>
      )}
      {unreadableRecords.map((file) => (
        <p key={file} className="stage-note warning">
          The record {file} cannot be read.
        </p>
      ))}
      {feature === undefined && unreadableRecords.length === 0 && (
        <p className="stage-note">There are no stages yet. They appear here once a feature is built with the AIUP routine.</p>
      )}
      {feature !== undefined && (
        <ol className="stage-buttons">
          {stages.map((stage) => (
            <li key={stage.id}>
              <StageButton stage={stage} isSelected={stage.id === selected?.id} onChoose={() => onChoose(feature, stage.id)} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
