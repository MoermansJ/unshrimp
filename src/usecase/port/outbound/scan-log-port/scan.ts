import type { Finding } from "./finding.ts";

export interface Scan {
  id: string;
  hook: string;
  sessionId: string;
  stepId?: string;
  runId?: string;
  time: number;
  file: string;
  findings: Finding[];
  log?: string;
  exitCode?: number;
}
