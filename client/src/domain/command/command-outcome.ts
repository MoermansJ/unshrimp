import type { EndedOutcome } from "./ended-outcome.ts";
import type { ExitedOutcome } from "./exited-outcome.ts";
import type { StoppedOutcome } from "./stopped-outcome.ts";

export type CommandOutcome = EndedOutcome | ExitedOutcome | StoppedOutcome;
