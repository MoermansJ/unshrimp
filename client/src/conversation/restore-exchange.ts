import type { PastExchange } from "../domain/session/past-exchange.ts";
import { applyServerMessage } from "./apply-server-message.ts";
import { ExchangeKind } from "./exchange-kind.ts";
import { ExchangeStatus } from "./exchange-status.ts";
import type { Exchange } from "./exchange.ts";
import { readCommand } from "./read-command.ts";

export function restoreExchange({ id, input, startedAt, finishedAt, messages }: PastExchange): Exchange {
  const kind = readCommand(input) === undefined ? ExchangeKind.Prompt : ExchangeKind.Command;
  let exchanges: Exchange[] = [{ id, kind, prompt: input, parts: [], status: ExchangeStatus.Working, startedAt }];
  for (const message of messages) {
    if ("exchangeId" in message) {
      exchanges = applyServerMessage(exchanges, message, finishedAt);
    }
  }
  return exchanges[0];
}
