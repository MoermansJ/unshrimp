import { readFileSync } from "node:fs";
import type { AgentEvent } from "../../../../usecase/port/outbound/agent-event/agent-event.ts";
import { AgentEventKind } from "../../../../usecase/port/outbound/agent-event/agent-event-kind.ts";
import { CommandOutcomeKind } from "../../../../domain/command/command-outcome-kind.ts";
import type { CommandResult } from "./command-result.ts";
import { GrowingFile } from "./growing-file.ts";
import { OutputFiles } from "./output-files.ts";
import type { RunningCommand } from "./running-command.ts";

const POLL_MS = 100;

export class ClaudeCommands {
  private readonly running = new Map<string, RunningCommand>();
  private readonly knownFiles = new Set<string>();
  private timer: NodeJS.Timeout | undefined;
  private sessionId: string | undefined;

  constructor(
    private readonly report: (event: AgentEvent) => void,
    private readonly files = new OutputFiles(),
  ) {}

  useSession(sessionId: string): void {
    this.sessionId = sessionId;
  }

  start(commandId: string, command: string): void {
    for (const name of this.listFiles()) {
      this.knownFiles.add(name);
    }
    this.running.set(commandId, { shown: "" });
    this.report({ kind: AgentEventKind.CommandStarted, commandId, command });
    this.timer ??= setInterval(() => this.poll(), POLL_MS).unref();
  }

  useTask(commandId: string, taskId: string): void {
    const command = this.running.get(commandId);
    if (command !== undefined && command.file === undefined) {
      this.follow(command, this.files.nameOf(taskId));
    }
  }

  isRunning(commandId: string): boolean {
    return this.running.has(commandId);
  }

  end(commandId: string, result: CommandResult): void {
    const command = this.running.get(commandId);
    if (command === undefined) {
      return;
    }
    this.show(commandId, command, command.file?.readNew() ?? "");
    this.show(commandId, command, missingFrom(command.shown, fullTextOf(result)));
    this.running.delete(commandId);
    this.report({ kind: AgentEventKind.CommandEnded, commandId, outcome: result.outcome });
    if (this.running.size === 0) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  endAll(): void {
    for (const commandId of [...this.running.keys()]) {
      this.end(commandId, { text: "", outcome: { kind: CommandOutcomeKind.Stopped } });
    }
  }

  private poll(): void {
    this.findOnlyNewFile();
    for (const [commandId, command] of this.running) {
      this.show(commandId, command, command.file?.readNew() ?? "");
    }
  }

  private findOnlyNewFile(): void {
    const [command, another] = this.running.values();
    if (command === undefined || another !== undefined || command.file !== undefined) {
      return;
    }
    const newFiles = this.listFiles().filter((name) => !this.knownFiles.has(name));
    if (newFiles.length === 1) {
      this.follow(command, newFiles[0]!);
    }
  }

  private listFiles(): string[] {
    return this.sessionId === undefined ? [] : this.files.list(this.sessionId);
  }

  private follow(command: RunningCommand, name: string): void {
    if (this.listFiles().includes(name)) {
      this.knownFiles.add(name);
      command.file = new GrowingFile(this.files.pathOf(name));
    }
  }

  private show(commandId: string, command: RunningCommand, text: string): void {
    if (text !== "") {
      command.shown += text;
      this.report({ kind: AgentEventKind.CommandOutput, commandId, text });
    }
  }
}

function fullTextOf({ text, fullOutputPath }: CommandResult): string {
  if (fullOutputPath === undefined) {
    return text;
  }
  try {
    return readFileSync(fullOutputPath, "utf8");
  } catch {
    return text;
  }
}

function missingFrom(shown: string, full: string): string {
  if (shown === "") {
    return full;
  }
  const clean = shown.replaceAll("\r", "");
  const seen = clean.trimEnd();
  const all = full.replaceAll("\r", "").trimEnd();
  const missing = all.startsWith(seen) ? all.slice(seen.length) : "";
  const isLineEnded = clean.length > seen.length;
  return isLineEnded ? missing.replace(/^\n/, "") : missing;
}
