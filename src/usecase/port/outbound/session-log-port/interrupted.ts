import type { SessionEventKind } from "./session-event-kind.ts";

export interface Interrupted {
  kind: SessionEventKind.Interrupted;
  id: string;
  time: number;
}
