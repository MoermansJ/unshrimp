import type { SessionEvent } from "../port/outbound/session-log-port/session-event.ts";
import type { SessionLog } from "./session-log.ts";

export function mergeLogs(logs: SessionLog[]): SessionEvent[] {
  const byId = new Map<string, SessionEvent>();
  for (const event of logs.flatMap(({ events }) => events ?? [])) {
    if (!byId.has(event.id)) {
      byId.set(event.id, event);
    }
  }
  return [...byId.values()].sort((one, other) => one.time - other.time);
}
