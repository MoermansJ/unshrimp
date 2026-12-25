import type { StageEntryKind } from "./stage-entry-kind.ts";
import type { Step } from "./step/step.ts";

export interface Turn {
  kind: StageEntryKind.Turn;
  id: string;
  title: string;
  message: string;
  continuesMessage: boolean;
  steps: Step[];
  violationCount: number;
  request?: string;
  isWaiting: boolean;
  isInterrupted: boolean;
}
