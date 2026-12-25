import type { MessageType } from "./message-type.ts";

export interface ShowStagesMessage {
  type: MessageType.ShowStages;
  feature?: string;
  stageId?: string;
}
