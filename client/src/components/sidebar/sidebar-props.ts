import type { SessionSummary } from "../../session/session-summary.ts";
import type { View } from "../view-switch/view.ts";

export interface SidebarProps {
  view: View;
  session?: SessionSummary;
  onView: (view: View) => void;
  onNewSession: () => void;
}
