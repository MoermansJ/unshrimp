import type { ShellCommand } from "./shell-command.ts";
import type { ShellListener } from "./shell-listener.ts";

export interface ShellSession {
  run(command: string, listener: ShellListener): ShellCommand;
  close(): void;
}
