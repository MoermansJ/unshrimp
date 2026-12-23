import type { ShellSession } from "./shell-session.ts";

export interface ShellPort {
  open(): ShellSession;
}
