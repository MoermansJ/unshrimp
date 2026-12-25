import type { StageStatus } from "./stage-status.ts";

export interface StageSummary {
  id: string;
  name: string;
  isAdHoc: boolean;
  status: StageStatus;
  needsReviewer: boolean;
  turnCount: number;
  violationCount: number;
}
