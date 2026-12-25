import type { StepKind } from "./step-kind.ts";

export interface OtherStep {
  kind: StepKind.Other;
  id: string;
  tool: string;
  subject: string;
}
