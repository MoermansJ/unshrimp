import type { ExitedOutcome } from "./exited-outcome.ts";
import type { StoppedOutcome } from "./stopped-outcome.ts";

export type CommandOutcome = ExitedOutcome | StoppedOutcome;
