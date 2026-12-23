import type { AgentEvent } from "../agent-event/agent-event.ts";
import type { RequestApproval } from "./request-approval.ts";

export interface AgentListener {
  onEvent(event: AgentEvent): void;
  requestApproval: RequestApproval;
}
