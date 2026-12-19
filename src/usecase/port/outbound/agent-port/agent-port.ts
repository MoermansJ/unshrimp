import type { AgentEvent } from "../agent-event/agent-event.ts";

export interface AgentPort {
  sendPrompt(text: string): AsyncIterable<AgentEvent>;
}
