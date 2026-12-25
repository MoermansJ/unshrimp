import type { StageDetails } from "../stage/stage-details.ts";
import type { StageSummary } from "../stage/stage-summary.ts";
import type { MessageType } from "./message-type.ts";

export interface StageListMessage {
  type: MessageType.StageList;
  features: string[];
  unreadableRecords: string[];
  feature?: string;
  stages: StageSummary[];
  selected?: StageDetails;
}
