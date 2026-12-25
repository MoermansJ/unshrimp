import type { StageRecords } from "./stage-records.ts";

export interface StageRecordPort {
  read(): Promise<StageRecords>;
}
