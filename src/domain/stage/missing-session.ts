import type { StageEntryKind } from "./stage-entry-kind.ts";

export interface MissingSession {
  kind: StageEntryKind.MissingSession;
  sessionId: string;
}
