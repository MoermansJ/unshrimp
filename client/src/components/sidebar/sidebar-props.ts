import type { SessionSummary } from "../../session/session-summary.ts";

export interface SidebarProps {
  session?: SessionSummary;
  onNewSession: () => void;
}
