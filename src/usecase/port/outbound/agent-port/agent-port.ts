import type { AgentListener } from "./agent-listener.ts";
import type { AgentSession } from "./agent-session.ts";

export interface AgentPort {
  open(listener: AgentListener, sessionId?: string): AgentSession;
}
