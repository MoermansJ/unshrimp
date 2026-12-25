import type { CommitRange } from "../commit-range.ts";
import type { StageStatus } from "../stage-status.ts";
import type { CheckRecord } from "./check-record.ts";
import type { ReviewRecord } from "./review-record.ts";

export interface StageRecord {
  id: string;
  name: string;
  isAdHoc: boolean;
  status: StageStatus;
  repository: string;
  scope?: string;
  startedFrom: string[];
  startedAt: string;
  finishedAt?: string;
  checks: CheckRecord[];
  sessions: string[];
  commits: CommitRange;
  review?: ReviewRecord;
}
