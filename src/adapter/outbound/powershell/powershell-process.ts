import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { CommandOutcomeKind } from "../../../domain/command/command-outcome-kind.ts";
import type { CommandOutcome } from "../../../domain/command/command-outcome.ts";
import type { ShellListener } from "../../../usecase/port/outbound/shell-port/shell-listener.ts";
import { endProcessTree } from "../process/end-process-tree.ts";
import type { EndReport } from "./end-report.ts";
import { findPowershell } from "./find-powershell.ts";
import { encodeCommand, encodedShellScript, findEndReport } from "./shell-script.ts";
import type { ShellState } from "./shell-state.ts";

const OUTPUT_BATCH_MS = 40;
const LAST_OUTPUT_MS = 200;

export class PowershellProcess {
  private readonly token = randomUUID();
  private readonly shell: ChildProcess;
  private listener: ShellListener | undefined;
  private onReport: ((report: EndReport) => void) | undefined;
  private unsent = "";
  private held = "";
  private batchTimer: NodeJS.Timeout | undefined;
  private isStopping = false;
  private hasEnded = false;

  constructor({ folder, variables }: ShellState, defaultFolder: string) {
    const options = ["-NoLogo", "-NoProfile", "-OutputFormat", "Text", "-EncodedCommand", encodedShellScript(this.token)];
    const line = `${findPowershell()} ${options.join(" ")} 2>&1`;
    const [program, args] = process.platform === "win32" ? ["cmd.exe", ["/d", "/s", "/c", `"${line}"`]] : ["sh", ["-c", line]];
    this.shell = spawn(program as string, args as string[], {
      cwd: existsSync(folder) ? folder : defaultFolder,
      env: variables,
      stdio: ["pipe", "pipe", "ignore"],
      windowsHide: true,
      windowsVerbatimArguments: true,
    });
    this.shell.stdout?.setEncoding("utf8").on("data", (text: string) => this.read(text));
    this.shell.stdin?.on("error", () => {});
    this.shell.once("error", (error) => this.fail(error));
    this.shell.once("exit", (exitCode) => this.finishAfterExit(exitCode ?? 1));
  }

  get isUsable(): boolean {
    return !this.hasEnded && !this.isStopping;
  }

  run(command: string, listener: ShellListener, onReport: (report: EndReport) => void): void {
    this.listener = listener;
    this.onReport = onReport;
    this.shell.stdin?.write(encodeCommand(command));
  }

  stop(): void {
    this.isStopping = true;
    endProcessTree(this.shell);
  }

  private read(text: string): void {
    const { before, report, held } = findEndReport(this.held + text, this.token);
    this.held = held;
    this.unsent += before;
    if (report === undefined) {
      this.batchTimer ??= setTimeout(() => this.sendOutput(), OUTPUT_BATCH_MS);
      return;
    }
    const endReport = JSON.parse(Buffer.from(report, "base64").toString("utf8")) as EndReport;
    if (!this.isStopping) {
      this.onReport?.(endReport);
      this.finish({ kind: CommandOutcomeKind.Exited, exitCode: endReport.exitCode });
    }
  }

  private sendOutput(): void {
    clearTimeout(this.batchTimer);
    this.batchTimer = undefined;
    const text = this.unsent;
    this.unsent = "";
    if (text !== "") {
      this.listener?.onOutput(text);
    }
  }

  private finish(outcome: CommandOutcome): void {
    this.sendOutput();
    const { listener } = this;
    this.listener = undefined;
    listener?.onEnd(outcome);
  }

  private finishAfterExit(exitCode: number): void {
    this.hasEnded = true;
    const outcome: CommandOutcome = this.isStopping
      ? { kind: CommandOutcomeKind.Stopped }
      : { kind: CommandOutcomeKind.Exited, exitCode };
    const timer = setTimeout(() => this.finish(outcome), LAST_OUTPUT_MS);
    this.shell.once("close", () => {
      clearTimeout(timer);
      this.finish(outcome);
    });
  }

  private fail(error: Error): void {
    this.hasEnded = true;
    this.unsent += `The shell could not be started: ${error.message}`;
    this.finish({ kind: CommandOutcomeKind.Exited, exitCode: 1 });
  }
}
