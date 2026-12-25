import type { CommandOutcome } from "../domain/command/command-outcome.ts";
import type { ExchangePartKind } from "./exchange-part-kind.ts";

export interface CommandPart {
  kind: ExchangePartKind.Command;
  commandId: string;
  command: string;
  output: string;
  outcome?: CommandOutcome;
}
