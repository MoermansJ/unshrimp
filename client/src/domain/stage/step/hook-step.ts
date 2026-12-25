import type { HookOutcome } from "./hook-outcome.ts";
import type { StepKind } from "./step-kind.ts";

export interface HookStep {
  kind: StepKind.Hook;
  id: string;
  name: string;
  outcome: HookOutcome;
  exitCode?: number;
}
