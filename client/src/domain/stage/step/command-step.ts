import type { CommandOutcome } from "../../command/command-outcome.ts";
import type { StepKind } from "./step-kind.ts";

export interface CommandStep {
  kind: StepKind.Command;
  id: string;
  command: string;
  outcome?: CommandOutcome;
}
