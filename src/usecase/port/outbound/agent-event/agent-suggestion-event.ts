import type { AgentEventKind } from "./agent-event-kind.ts";

export interface AgentSuggestionEvent {
  kind: AgentEventKind.Suggestion;
  text: string;
}
