import type { CommitRange } from "./commit-range.ts";
import type { StageCheck } from "./stage-check.ts";
import type { StageEntry } from "./stage-entry.ts";
import type { StageSummary } from "./stage-summary.ts";

export interface StageDetails extends StageSummary {
  checks: StageCheck[];
  repository: string;
  isRepositoryFound: boolean;
  commits: CommitRange;
  startedFrom: string[];
  entries: StageEntry[];
}
