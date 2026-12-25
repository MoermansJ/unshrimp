import type { SessionEvent } from "../port/outbound/session-log-port/session-event.ts";

export interface SessionLog {
  sessionId: string;
  events: SessionEvent[] | undefined;
}
