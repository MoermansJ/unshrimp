import type { MessageType } from "./message-type.ts";

export interface OpenStageDiffMessage {
  type: MessageType.OpenStageDiff;
  feature: string;
  stageId: string;
}
