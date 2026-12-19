import type { AgentEventKind } from "./agent-event-kind.ts";

export interface AgentToolDeniedEvent {
  kind: AgentEventKind.ToolDenied;
  message: string;
}
