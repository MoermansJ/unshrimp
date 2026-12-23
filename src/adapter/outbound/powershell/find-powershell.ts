import { spawnSync } from "node:child_process";

let found: string | undefined;

export function findPowershell(): string {
  found ??= process.platform !== "win32" || spawnSync("where", ["/q", "pwsh"]).status === 0 ? "pwsh" : "powershell";
  return found;
}
