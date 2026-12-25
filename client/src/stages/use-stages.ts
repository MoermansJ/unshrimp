import { useCallback, useEffect, useRef, useState } from "react";
import type { Connection } from "../connection/connection.ts";
import { MessageType } from "../domain/message/message-type.ts";
import type { StagesState } from "./stages-state.ts";
import { updateStages } from "./update-stages.ts";
import type { UseStagesResult } from "./use-stages-result.ts";

export function useStages({ send, listen }: Connection, isShown: boolean): UseStagesResult {
  const [stages, setStages] = useState<StagesState>({ contents: {}, diffs: {}, isLost: false });
  const placeRef = useRef<{ feature?: string; stageId?: string }>({});

  useEffect(
    () =>
      listen({
        onMessage: (message) => {
          if (message.type === MessageType.StageList) {
            placeRef.current = { feature: message.feature, stageId: message.selected?.id };
          }
          setStages((previous) => updateStages(previous, message));
        },
        onLost: () => setStages((previous) => ({ ...previous, isLost: true })),
      }),
    [listen],
  );

  useEffect(() => {
    if (!isShown) {
      return;
    }
    send({ type: MessageType.ShowStages, ...placeRef.current });
    return () => void send({ type: MessageType.HideStages });
  }, [isShown, send]);

  const choose = useCallback(
    (feature: string, stageId?: string) => void send({ type: MessageType.ShowStages, feature, stageId }),
    [send],
  );

  const openStep = useCallback(
    (feature: string, stageId: string, stepId: string) =>
      void send({ type: MessageType.OpenStep, feature, stageId, stepId }),
    [send],
  );

  const openDiff = useCallback(
    (feature: string, stageId: string) => void send({ type: MessageType.OpenStageDiff, feature, stageId }),
    [send],
  );

  return { ...stages, choose, openStep, openDiff };
}
