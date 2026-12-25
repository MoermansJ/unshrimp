import type { FeatureRecord } from "../../../../domain/stage/record/feature-record.ts";

export interface StageRecords {
  records: FeatureRecord[];
  unreadable: string[];
}
