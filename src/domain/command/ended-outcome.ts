import type { CommandOutcomeKind } from "./command-outcome-kind.ts";

export interface EndedOutcome {
  kind: CommandOutcomeKind.Ended;
}
