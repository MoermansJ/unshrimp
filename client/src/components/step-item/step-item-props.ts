import type { StepContent } from "../../domain/stage/step/step-content.ts";
import type { Step } from "../../domain/stage/step/step.ts";

export interface StepItemProps {
  step: Step;
  content?: StepContent;
  onOpen: (stepId: string) => void;
}
