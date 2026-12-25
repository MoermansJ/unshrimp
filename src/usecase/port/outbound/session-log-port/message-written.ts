import type { SessionEventKind } from "./session-event-kind.ts";

export interface MessageWritten {
  kind: SessionEventKind.MessageWritten;
  id: string;
  time: number;
  text: string;
}
