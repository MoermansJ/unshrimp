import type { StageRecord } from "./stage-record.ts";

export interface FeatureRecord {
  feature: string;
  stages: StageRecord[];
}
