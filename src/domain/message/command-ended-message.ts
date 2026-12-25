import type { CommandOutcome } from "../command/command-outcome.ts";
import type { MessageType } from "./message-type.ts";

export interface CommandEndedMessage {
  type: MessageType.CommandEnded;
  exchangeId: string;
  commandId: string;
  outcome: CommandOutcome;
}
