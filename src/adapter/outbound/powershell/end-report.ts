import type { ShellState } from "./shell-state.ts";

export interface EndReport extends ShellState {
  exitCode: number;
}
