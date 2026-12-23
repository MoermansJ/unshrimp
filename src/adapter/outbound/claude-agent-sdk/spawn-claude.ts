import { spawn } from "node:child_process";
import type { SpawnedProcess, SpawnOptions } from "@anthropic-ai/claude-agent-sdk";
import { endProcessTree } from "../process/end-process-tree.ts";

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
