import type { ApprovalAction } from "../../../../domain/approval/approval-action.ts";
import type { AgentEventKind } from "./agent-event-kind.ts";

export interface AgentFileChangedEvent {
  kind: AgentEventKind.FileChanged;
  action: ApprovalAction;
}
