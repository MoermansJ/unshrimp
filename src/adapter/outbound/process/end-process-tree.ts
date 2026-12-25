import { spawn, type ChildProcess } from "node:child_process";
import { encodedEndTreeScript } from "./end-tree-script.ts";

export function endProcessTree(child: ChildProcess): void {
  if (process.platform !== "win32" || child.pid === undefined) {
    child.kill();
    return;
  }
  const { pid } = child;
  const args = ["-NoLogo", "-NoProfile", "-NonInteractive", "-EncodedCommand", encodedEndTreeScript(pid)];
  const helper = spawn("powershell.exe", args, { stdio: "ignore", windowsHide: true });
  helper.once("error", () => endWithTaskkill(child, pid));
  helper.once("exit", () => endWithTaskkill(child, pid));
}

function endWithTaskkill(child: ChildProcess, pid: number): void {
  if (child.exitCode !== null || child.signalCode !== null) {
    return;
  }
  const taskkill = spawn("taskkill", ["/pid", String(pid), "/t", "/f"], { stdio: "ignore", windowsHide: true });
  taskkill.once("error", () => child.kill());
}
