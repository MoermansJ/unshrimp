import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { endProcessTree } from "./end-process-tree.ts";

const options = { timeout: 30_000, skip: process.platform !== "win32" };

const parentScript = `
const { spawn } = require("node:child_process");
const { writeFileSync } = require("node:fs");
const children = Array.from({ length: 15 }, () => spawn("ping", ["-t", "localhost"], { stdio: "ignore", windowsHide: true }));
children.forEach((child) => child.once("exit", () => writeFileSync(process.argv[1], "")));
console.log(JSON.stringify(children.map(({ pid }) => pid)));
`;

function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

test("a program is ended before its children, so it cannot carry on without them (FR-004, TS-017)", options, async (context) => {
  const folder = mkdtempSync(join(tmpdir(), "unshrimp-process-"));
  context.after(() => rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
  const marker = join(folder, "carried-on.txt");
  const program = spawn(process.execPath, ["-e", parentScript, marker], { windowsHide: true });
  const [line] = await once(program.stdout, "data");
  const children = JSON.parse(String(line)) as number[];
  const exit = once(program, "exit");
  endProcessTree(program);
  await exit;
  while (children.some(isRunning)) {
    await sleep(20);
  }
  assert.equal(children.length, 15);
  assert.equal(existsSync(marker), false);
});
