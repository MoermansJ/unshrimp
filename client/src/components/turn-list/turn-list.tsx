import { useState } from "react";
import { StageEntryKind } from "../../domain/stage/stage-entry-kind.ts";
import { TurnItem } from "./turn-item.tsx";
import type { TurnListProps } from "./turn-list-props.ts";

export function TurnList({ entries, contents, onOpenStep }: TurnListProps) {
  const turns = entries.filter((entry) => entry.kind === StageEntryKind.Turn);
  const [firstOpened, setFirstOpened] = useState<string>();
  const [chosen, setChosen] = useState<Record<string, boolean>>({});
  if (firstOpened === undefined && turns.length > 0) {
    setFirstOpened((turns.find(({ isWaiting }) => isWaiting) ?? turns[0]).id);
  }

  if (entries.length === 0) {
    return <p className="stage-note">Nothing ran in this stage yet.</p>;
  }
  return (
    <ol className="turns">
      {entries.map((entry) => {
        if (entry.kind === StageEntryKind.MissingSession) {
          return (
            <li key={entry.sessionId} className="stage-note warning">
              The turns of session {entry.sessionId} cannot be shown, because its file is gone or cannot be read.
            </li>
          );
        }
        const isOpen = chosen[entry.id] ?? entry.id === firstOpened;
        return (
          <TurnItem
            key={entry.id}
            turn={entry}
            number={turns.indexOf(entry) + 1}
            isOpen={isOpen}
            contents={contents}
            onToggle={() => setChosen({ ...chosen, [entry.id]: !isOpen })}
            onOpenStep={onOpenStep}
          />
        );
      })}
    </ol>
  );
}
