import type { SessionStatus } from "./session-status.ts";

export interface SessionSummary {
  title: string;
  status: SessionStatus;
  preview: string;
}
