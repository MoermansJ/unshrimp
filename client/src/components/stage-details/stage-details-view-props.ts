import type { StageDiff } from "../../domain/stage/diff/stage-diff.ts";
import type { StageDetails } from "../../domain/stage/stage-details.ts";
import type { StepContent } from "../../domain/stage/step/step-content.ts";

export interface StageDetailsViewProps {
  stage: StageDetails;
  contents: Record<string, StepContent>;
  diff?: StageDiff;
  onOpenStep: (stepId: string) => void;
  onOpenDiff: () => void;
}
