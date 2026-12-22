import type { AgentEvent } from "../agent-event/agent-event.ts";
import type { RequestApproval } from "./request-approval.ts";

export interface AgentPort {
  sendPrompt(
    text: string,
    requestApproval: RequestApproval,
    signal: AbortSignal,
  ): AsyncIterable<AgentEvent>;
}
