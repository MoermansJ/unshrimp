import type { StagesState } from "./stages-state.ts";

export interface UseStagesResult extends StagesState {
  choose: (feature: string, stageId?: string) => void;
  openStep: (feature: string, stageId: string, stepId: string) => void;
  openDiff: (feature: string, stageId: string) => void;
}
