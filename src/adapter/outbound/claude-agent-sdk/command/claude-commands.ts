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
  private readonly expected = new Map<string, string>();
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

  expect(commandId: string, command: string): void {
    this.rememberFiles();
    this.expected.set(commandId, command);
    this.keepPolling();
  }

  forget(commandId: string): void {
    this.expected.delete(commandId);
    this.stopPollingWhenIdle();
  }

  start(commandId: string, command: string): void {
    this.rememberFiles();
    this.begin(commandId, command);
  }

  useTask(commandId: string, taskId: string): void {
    this.beginExpected(commandId);
    const command = this.running.get(commandId);
    if (command !== undefined && command.file === undefined) {
      this.follow(command, this.files.nameOf(taskId));
    }
  }

  knows(commandId: string): boolean {
    return this.running.has(commandId) || this.expected.has(commandId);
  }

  end(commandId: string, result: CommandResult): void {
    if (result.outcome.kind === CommandOutcomeKind.Stopped) {
      this.forget(commandId);
    }
    this.beginExpected(commandId);
    const command = this.running.get(commandId);
    if (command === undefined) {
      return;
    }
    this.show(commandId, command, command.file?.readNew() ?? "");
    this.show(commandId, command, missingFrom(command.shown, fullTextOf(result)));
    this.running.delete(commandId);
    this.report({ kind: AgentEventKind.CommandEnded, commandId, outcome: result.outcome });
    this.stopPollingWhenIdle();
  }

  endAll(): void {
    this.expected.clear();
    this.stopPollingWhenIdle();
    for (const commandId of [...this.running.keys()]) {
      this.end(commandId, { text: "", outcome: { kind: CommandOutcomeKind.Stopped } });
    }
  }

  private begin(commandId: string, command: string): void {
    this.expected.delete(commandId);
    this.running.set(commandId, { shown: "" });
    this.report({ kind: AgentEventKind.CommandStarted, commandId, command });
    this.keepPolling();
  }

  private beginExpected(commandId: string): void {
    const command = this.expected.get(commandId);
    if (command !== undefined) {
      this.begin(commandId, command);
    }
  }

  private beginOnlyExpected(): void {
    const [commandId, another] = this.expected.keys();
    if (commandId !== undefined && another === undefined && this.running.size === 0 && this.newFiles().length > 0) {
      this.beginExpected(commandId);
    }
  }

  private keepPolling(): void {
    this.timer ??= setInterval(() => this.poll(), POLL_MS).unref();
  }

  private stopPollingWhenIdle(): void {
    if (this.running.size === 0 && this.expected.size === 0) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  private rememberFiles(): void {
    for (const name of this.listFiles()) {
      this.knownFiles.add(name);
    }
  }

  private newFiles(): string[] {
    return this.listFiles().filter((name) => !this.knownFiles.has(name));
  }

  private poll(): void {
    this.beginOnlyExpected();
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
    const [file, anotherFile] = this.newFiles();
    if (file !== undefined && anotherFile === undefined) {
      this.follow(command, file);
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
