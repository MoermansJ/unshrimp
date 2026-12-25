import type { StageSummary } from "../../domain/stage/stage-summary.ts";

export interface StageButtonProps {
  stage: StageSummary;
  isSelected: boolean;
  onChoose: () => void;
}
