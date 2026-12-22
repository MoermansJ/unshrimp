import { spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import type { SpawnedProcess, SpawnOptions } from "@anthropic-ai/claude-agent-sdk";

export function spawnClaude({ command, args, cwd, env }: SpawnOptions, stop: AbortSignal): SpawnedProcess {
  const claude = spawn(command, args, { cwd, env, stdio: ["pipe", "pipe", "ignore"], windowsHide: true });
  const endWithItsCommands = () => endProcessTree(claude);
  stop.addEventListener("abort", endWithItsCommands, { once: true });
  claude.once("exit", () => stop.removeEventListener("abort", endWithItsCommands));
  if (stop.aborted) {
    endWithItsCommands();
  }
  return claude;
}

function endProcessTree(child: ChildProcess): void {
  if (process.platform !== "win32" || child.pid === undefined) {
    child.kill();
    return;
  }
  const taskkill = spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], { stdio: "ignore", windowsHide: true });
  taskkill.once("error", () => child.kill());
}
