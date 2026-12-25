import type { CommitRange } from "../commit-range.ts";
import type { StageCheck } from "../stage-check.ts";
import type { StageStatus } from "../stage-status.ts";
import type { ReviewRecord } from "./review-record.ts";

export interface StageRecord {
  id: string;
  name: string;
  isAdHoc: boolean;
  status: StageStatus;
  repository: string;
  startedFrom: string[];
  startedAt: string;
  finishedAt?: string;
  checks: StageCheck[];
  sessions: string[];
  commits: CommitRange;
  review?: ReviewRecord;
}
