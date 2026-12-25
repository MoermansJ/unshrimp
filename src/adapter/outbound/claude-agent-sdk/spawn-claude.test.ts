import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import { spawnClaude } from "./spawn-claude.ts";

function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

test("stopping Claude also ends the command it is running (BR-009)", { skip: process.platform !== "win32" }, async () => {
  const script = `
    const command = require("child_process").spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"]);
    console.log(command.pid);
    setInterval(() => {}, 1000);
  `;
  const stop = new AbortController();
  const options = { command: process.execPath, args: ["-e", script], env: process.env, signal: stop.signal };
  const claude = spawnClaude(options, stop.signal);
  const [output] = await once(claude.stdout, "data");
  const commandPid = Number(String(output));
  assert.equal(isRunning(commandPid), true);

  const exited = new Promise<void>((resolve) => claude.once("exit", () => resolve()));
  stop.abort();
  await exited;
  for (let attempt = 0; attempt < 50 && isRunning(commandPid); attempt++) {
    await wait(50);
  }
  assert.equal(isRunning(commandPid), false);
});
