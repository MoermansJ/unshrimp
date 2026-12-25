import type { StepContent } from "../../domain/stage/step/step-content.ts";

export interface StepContentViewProps {
  content?: StepContent;
  command?: string;
}
