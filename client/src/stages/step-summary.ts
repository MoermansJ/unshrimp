import type { StepTone } from "./step-tone.ts";

export interface StepSummary {
  name: string;
  subject: string;
  isHook: boolean;
  canOpen: boolean;
  result?: { text: string; tone: StepTone };
}
