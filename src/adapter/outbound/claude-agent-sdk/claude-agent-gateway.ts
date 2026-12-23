import { query } from "@anthropic-ai/claude-agent-sdk";
import type { AgentListener } from "../../../usecase/port/outbound/agent-port/agent-listener.ts";
import type { AgentPort } from "../../../usecase/port/outbound/agent-port/agent-port.ts";
import type { AgentSession } from "../../../usecase/port/outbound/agent-port/agent-session.ts";
import type { RunQuery } from "./claude-query.ts";
import { ClaudeSession } from "./claude-session.ts";
import { OutputStore } from "./shared-command/output-store.ts";

export class ClaudeAgentGateway implements AgentPort {
  private readonly outputs: OutputStore;

  constructor(
    private readonly projectFolder: string,
    outputsFolder: string,
    private readonly runQuery: RunQuery = query,
  ) {
    this.outputs = new OutputStore(outputsFolder);
    this.outputs.prepare();
  }

  open(listener: AgentListener, sessionId?: string): AgentSession {
    return new ClaudeSession(this.runQuery, listener, this.outputs, this.projectFolder, sessionId);
  }
}
