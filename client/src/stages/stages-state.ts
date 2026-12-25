import type { StageListMessage } from "../domain/message/stage-list-message.ts";
import type { StageDiff } from "../domain/stage/diff/stage-diff.ts";
import type { StepContent } from "../domain/stage/step/step-content.ts";

export interface StagesState {
  list?: StageListMessage;
  contents: Record<string, StepContent>;
  diffs: Record<string, StageDiff>;
  isLost: boolean;
}
