import type { MessageType } from "./message-type.ts";

export interface OpenStepMessage {
  type: MessageType.OpenStep;
  feature: string;
  stageId: string;
  stepId: string;
}
