import type { StepContentKind } from "./step-content-kind.ts";

export interface UnavailableContent {
  kind: StepContentKind.Unavailable;
}
