import type { StepContent } from "../stage/step/step-content.ts";
import type { MessageType } from "./message-type.ts";

export interface StepContentMessage {
  type: MessageType.StepContent;
  feature: string;
  stageId: string;
  stepId: string;
  content: StepContent;
}
