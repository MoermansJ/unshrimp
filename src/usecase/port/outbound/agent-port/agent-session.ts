import type { SharedCommand } from "../../../../domain/command/shared-command.ts";

export interface AgentSession {
  send(promptId: string, text: string): void;
  share(command: SharedCommand): void;
  takeBack(promptId: string): Promise<boolean>;
  stop(promptId: string): Promise<void>;
  close(): void;
}
