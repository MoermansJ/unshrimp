import type { AgentEventKind } from "./agent-event-kind.ts";

export interface AgentTurnEndedEvent {
  kind: AgentEventKind.TurnEnded;
  failure?: string;
}
