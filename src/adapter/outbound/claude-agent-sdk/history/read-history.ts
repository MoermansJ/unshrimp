import { CommandOutcomeKind } from "../../../../domain/command/command-outcome-kind.ts";
import type { CommandOutcome } from "../../../../domain/command/command-outcome.ts";
import type { PastExchange } from "../../../../domain/session/past-exchange.ts";
import { SdkContentBlockType } from "../sdk-message/sdk-content-block-type.ts";
import { SdkMessageType } from "../sdk-message/sdk-message-type.ts";
import { STILL_RUNNING, STOPPED_BY_USER } from "../shared-command/describe-command.ts";
import { PastExchangeBuilder } from "./past-exchange-builder.ts";
import type { StoredMessage } from "./stored-message.ts";
import { isInterruption, readPrompt, readTypedCommands, textsOf } from "./stored-input.ts";

const SUMMARIZED = "Continued from an earlier part of this session";
const EXIT_CODE = /^Exit code (\d+)$/;

export function readHistory(messages: StoredMessage[]): PastExchange[] {
  const exchanges: PastExchangeBuilder[] = [];
  let openCommand: string | undefined;

  const start = (message: StoredMessage, input: string, isTypedCommand = false) => {
    const id = `${message.uuid}-${exchanges.length}`;
    const exchange = new PastExchangeBuilder(id, input, timeOf(message), isTypedCommand);
    exchanges.push(exchange);
    return exchange;
  };
  const endCommand = (message: StoredMessage, output: string, outcome: CommandOutcome) => {
    if (openCommand !== undefined) {
      start(message, `!${openCommand}`, true).addCommand(openCommand, output, outcome);
      openCommand = undefined;
    }
  };
  const readInput = (message: StoredMessage, text: string) => {
    const { commands, rest } = readTypedCommands(text);
    for (const stored of commands) {
      if (stored.command === undefined) {
        endCommand(message, ...readTypedResult(stored.output, stored.errors));
      } else {
        endCommand(message, "", { kind: CommandOutcomeKind.Stopped });
        openCommand = stored.command;
      }
    }
    const prompt = readPrompt(rest);
    if (isInterruption(rest)) {
      exchanges.at(-1)?.stop();
    } else if (prompt !== undefined) {
      start(message, prompt);
    }
  };

  for (const message of messages) {
    const { content } = message.message;
    if (message.parent_tool_use_id !== null || message.isCompletedLocalCommand) {
      continue;
    }
    if (message.type === SdkMessageType.Assistant && typeof content !== "string") {
      (exchanges.at(-1) ?? start(message, SUMMARIZED)).addReply(content);
    } else if (message.type === SdkMessageType.User) {
      const results = typeof content === "string" ? [] : content.filter(({ type }) => type === SdkContentBlockType.ToolResult);
      results.forEach((result) => exchanges.find((exchange) => exchange.isWaitingFor(result))?.addResult(result));
      textsOf(content).forEach((text) => readInput(message, text));
    }
    const newest = exchanges.at(-1);
    if (newest !== undefined) {
      newest.finishedAt = Math.max(newest.finishedAt, timeOf(message));
    }
  }
  return exchanges.map((exchange) => exchange.build());
}

function readTypedResult(output: string, errors: string): [string, CommandOutcome] {
  if (errors === STILL_RUNNING || errors === STOPPED_BY_USER) {
    return [output, { kind: CommandOutcomeKind.Stopped }];
  }
  const exitCode = EXIT_CODE.exec(errors)?.[1];
  if (errors === "" || exitCode !== undefined) {
    return [output, { kind: CommandOutcomeKind.Exited, exitCode: Number(exitCode ?? 0) }];
  }
  return [[output, errors].filter(Boolean).join("\n"), { kind: CommandOutcomeKind.Ended }];
}

function timeOf({ timestamp }: StoredMessage): number {
  return timestamp === undefined ? 0 : Date.parse(timestamp);
}
