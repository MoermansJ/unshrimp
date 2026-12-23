import type { AgentEventKind } from "./agent-event-kind.ts";

export interface AgentCommandOutputEvent {
  kind: AgentEventKind.CommandOutput;
  commandId: string;
  text: string;
}
