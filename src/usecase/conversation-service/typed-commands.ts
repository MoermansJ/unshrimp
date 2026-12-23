import type { CommandOutcome } from "../../domain/command/command-outcome.ts";
import type { SharedCommand } from "../../domain/command/shared-command.ts";
import { MessageType } from "../../domain/message/message-type.ts";
import type { ServerMessage } from "../../domain/message/server-message.ts";
import type { ShellSession } from "../port/outbound/shell-port/shell-session.ts";
import type { TypedCommand } from "./typed-command.ts";

export class TypedCommands {
  private readonly commands = new Map<string, TypedCommand>();
  private foregroundId: string | undefined;

  constructor(
    private readonly shell: ShellSession,
    private readonly send: (message: ServerMessage) => void,
    private readonly share: (command: SharedCommand) => void,
    private readonly onIdle: () => void,
  ) {}

  get isBusy(): boolean {
    return this.foregroundId !== undefined;
  }

  start(exchangeId: string, command: string): void {
    this.foregroundId = exchangeId;
    this.send({ type: MessageType.CommandStarted, exchangeId, commandId: exchangeId, command });
    const shellCommand = this.shell.run(command, {
      onOutput: (text) => this.addOutput(exchangeId, text),
      onEnd: (outcome) => this.end(exchangeId, outcome),
    });
    this.commands.set(exchangeId, { command, shellCommand, unsharedOutput: "", isShared: false });
  }

  stop(exchangeId: string): boolean {
    const command = this.commands.get(exchangeId);
    if (command === undefined || command.outcome !== undefined) {
      return false;
    }
    command.shellCommand.stop();
    return true;
  }

  moveToBackground(exchangeId: string): void {
    if (this.foregroundId !== exchangeId) {
      return;
    }
    this.commands.get(exchangeId)?.shellCommand.moveToBackground();
    this.foregroundId = undefined;
    this.send({ type: MessageType.CommandInBackground, exchangeId });
    this.onIdle();
  }

  shareNewOutput(): void {
    for (const [exchangeId, typed] of this.commands) {
      const { command, unsharedOutput: output, outcome } = typed;
      if (!typed.isShared || output !== "" || outcome !== undefined) {
        this.share({ command, output, ...(outcome && { outcome }) });
      }
      typed.isShared = true;
      typed.unsharedOutput = "";
      if (outcome !== undefined) {
        this.commands.delete(exchangeId);
      }
    }
  }

  private addOutput(exchangeId: string, text: string): void {
    const command = this.commands.get(exchangeId);
    if (command !== undefined) {
      command.unsharedOutput += text;
      this.send({ type: MessageType.CommandOutput, exchangeId, commandId: exchangeId, text });
    }
  }

  private end(exchangeId: string, outcome: CommandOutcome): void {
    const command = this.commands.get(exchangeId);
    if (command === undefined) {
      return;
    }
    command.outcome = outcome;
    this.send({ type: MessageType.CommandEnded, exchangeId, commandId: exchangeId, outcome });
    if (this.foregroundId === exchangeId) {
      this.foregroundId = undefined;
      this.shareNewOutput();
      this.onIdle();
    }
  }
}
