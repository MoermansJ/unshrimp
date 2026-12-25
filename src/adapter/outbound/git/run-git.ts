import { execFile } from "node:child_process";
import { promisify } from "node:util";

const LARGEST_OUTPUT = 256 * 1024 * 1024;
const run = promisify(execFile);

export async function runGit(folder: string, args: string[], env: Record<string, string> = {}): Promise<string> {
  const { stdout } = await run("git", ["-c", "core.quotePath=false", ...args], {
    cwd: folder,
    env: { ...process.env, GIT_OPTIONAL_LOCKS: "0", ...env },
    maxBuffer: LARGEST_OUTPUT,
    windowsHide: true,
  });
  return stdout;
}
