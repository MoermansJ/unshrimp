import type { CommandOutcome } from "../../domain/command/command-outcome.ts";
import type { ShellCommand } from "../port/outbound/shell-port/shell-command.ts";

export interface TypedCommand {
  command: string;
  shellCommand: ShellCommand;
  unsharedOutput: string;
  outcome?: CommandOutcome;
  isShared: boolean;
}
