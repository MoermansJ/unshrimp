import { MessageType } from "../domain/message/message-type.ts";
import type { ServerMessage } from "../domain/message/server-message.ts";
import type { StagesState } from "./stages-state.ts";

export function updateStages(stages: StagesState, message: ServerMessage): StagesState {
  switch (message.type) {
    case MessageType.StageList:
      return { ...stages, list: message };
    case MessageType.StepContent:
      return { ...stages, contents: { ...stages.contents, [message.stepId]: message.content } };
    case MessageType.StageDiff:
      return { ...stages, diffs: { ...stages.diffs, [message.stageId]: message.diff } };
    default:
      return stages;
  }
}
