import type { CommandOutcome } from "../../../../domain/command/command-outcome.ts";

export interface ShellListener {
  onOutput(text: string): void;
  onEnd(outcome: CommandOutcome): void;
}
