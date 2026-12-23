import type { ConversationPort } from "../conversation-port/conversation-port.ts";

export interface SessionPort {
  readonly conversation: ConversationPort | undefined;
  showList(): Promise<void>;
  open(sessionId: string | undefined): Promise<void>;
  leave(): Promise<void>;
  close(): void;
}
