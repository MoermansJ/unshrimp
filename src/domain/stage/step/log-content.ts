import type { StepContentKind } from "./step-content-kind.ts";

export interface LogContent {
  kind: StepContentKind.Log;
  text: string;
}
