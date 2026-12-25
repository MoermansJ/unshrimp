import type { CommandOutcome } from "./command-outcome.ts";

export interface SharedCommand {
  command: string;
  output: string;
  outcome?: CommandOutcome;
}
