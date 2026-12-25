import type { AgentSettings } from "./agent-settings.ts";
import type { ApprovalMode } from "./approval-mode.ts";
import type { RememberedChoice } from "./remembered-choice.ts";

export interface SessionSettings {
  mode: ApprovalMode;
  agent?: AgentSettings;
  remembered: RememberedChoice;
}
