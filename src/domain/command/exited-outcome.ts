import type { CommandOutcomeKind } from "./command-outcome-kind.ts";

export interface ExitedOutcome {
  kind: CommandOutcomeKind.Exited;
  exitCode: number;
}
