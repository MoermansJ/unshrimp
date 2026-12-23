export interface AgentSession {
  send(promptId: string, text: string): void;
  takeBack(promptId: string): Promise<boolean>;
  stop(promptId: string): Promise<void>;
  close(): void;
}
