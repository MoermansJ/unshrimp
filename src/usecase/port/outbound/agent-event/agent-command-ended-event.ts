import type { CommandOutcome } from "../../../../domain/command/command-outcome.ts";
import type { AgentEventKind } from "./agent-event-kind.ts";

export interface AgentCommandEndedEvent {
  kind: AgentEventKind.CommandEnded;
  commandId: string;
  outcome: CommandOutcome;
}
