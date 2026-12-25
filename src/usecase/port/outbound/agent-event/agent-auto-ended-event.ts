import type { AgentEventKind } from "./agent-event-kind.ts";

export interface AgentAutoEndedEvent {
  kind: AgentEventKind.AutoEnded;
}
