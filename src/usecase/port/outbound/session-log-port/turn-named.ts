import type { SessionEventKind } from "./session-event-kind.ts";

export interface TurnNamed {
  kind: SessionEventKind.TurnNamed;
  id: string;
  time: number;
  stageId: string;
  title?: string;
  request?: string;
}
