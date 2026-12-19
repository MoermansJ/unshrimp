import type { AgentEventKind } from "./agent-event-kind.ts";

export interface AgentChunkEvent {
  kind: AgentEventKind.Chunk;
  text: string;
}
