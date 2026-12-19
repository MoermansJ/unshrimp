import type { AgentEventKind } from "./agent-event-kind.ts";

export interface AgentCompleteEvent {
  kind: AgentEventKind.Complete;
}
