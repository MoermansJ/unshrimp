import type { StageDetails } from "../../domain/stage/stage-details.ts";

export interface StageHeaderProps {
  stage: StageDetails;
  isDiffShown: boolean;
  onToggleDiff: () => void;
}
