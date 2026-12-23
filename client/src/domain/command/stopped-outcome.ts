import type { CommandOutcomeKind } from "./command-outcome-kind.ts";

export interface StoppedOutcome {
  kind: CommandOutcomeKind.Stopped;
}
