import type { StageDiff } from "../stage/diff/stage-diff.ts";
import type { MessageType } from "./message-type.ts";

export interface StageDiffMessage {
  type: MessageType.StageDiff;
  feature: string;
  stageId: string;
  diff: StageDiff;
}
