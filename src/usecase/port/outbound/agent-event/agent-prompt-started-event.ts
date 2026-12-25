import type { AgentEventKind } from "./agent-event-kind.ts";

export interface AgentPromptStartedEvent {
  kind: AgentEventKind.PromptStarted;
  promptId: string;
}
