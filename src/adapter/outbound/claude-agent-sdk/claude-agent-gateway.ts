import { query } from "@anthropic-ai/claude-agent-sdk";
import type { AgentListener } from "../../../usecase/port/outbound/agent-port/agent-listener.ts";
import type { AgentPort } from "../../../usecase/port/outbound/agent-port/agent-port.ts";
import type { AgentSession } from "../../../usecase/port/outbound/agent-port/agent-session.ts";
import type { RunQuery } from "./claude-query.ts";
import { ClaudeSession } from "./claude-session.ts";

export class ClaudeAgentGateway implements AgentPort {
  constructor(private readonly runQuery: RunQuery = query) {}

  open(listener: AgentListener): AgentSession {
    return new ClaudeSession(this.runQuery, listener);
  }
}
