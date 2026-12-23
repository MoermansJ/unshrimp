import type { AgentSettings } from "../../../../domain/settings/agent-settings.ts";
import type { ApprovalMode } from "../../../../domain/settings/approval-mode.ts";
import type { EffortLevel } from "../../../../domain/settings/effort-level.ts";
import type { SharedCommand } from "../../../../domain/command/shared-command.ts";

export interface AgentSession {
  send(promptId: string, text: string): void;
  share(command: SharedCommand): void;
  takeBack(promptId: string): Promise<boolean>;
  stop(promptId: string): Promise<void>;
  setMode(mode: ApprovalMode): Promise<void>;
  setModel(model: string | undefined): Promise<void>;
  setEffort(effort: EffortLevel | undefined): Promise<void>;
  readSettings(): Promise<AgentSettings>;
  close(): void;
}
