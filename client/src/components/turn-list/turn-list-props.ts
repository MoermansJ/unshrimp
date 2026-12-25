import type { StageEntry } from "../../domain/stage/stage-entry.ts";
import type { StepContent } from "../../domain/stage/step/step-content.ts";

export interface TurnListProps {
  entries: StageEntry[];
  contents: Record<string, StepContent>;
  onOpenStep: (stepId: string) => void;
}
