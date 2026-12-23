import { spawn, type ChildProcess } from "node:child_process";

export function endProcessTree(child: ChildProcess): void {
  if (process.platform !== "win32" || child.pid === undefined) {
    child.kill();
    return;
  }
  const taskkill = spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], { stdio: "ignore", windowsHide: true });
  taskkill.once("error", () => child.kill());
}
