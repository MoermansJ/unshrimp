import type { AgentEventKind } from "./agent-event-kind.ts";

export interface AgentCommandStartedEvent {
  kind: AgentEventKind.CommandStarted;
  commandId: string;
  command: string;
}
