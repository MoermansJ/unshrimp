import type { Scan } from "../port/outbound/scan-log-port/scan.ts";

export interface ScanRun {
  id: string;
  sessionId: string;
  time: number;
  scans: [Scan, ...Scan[]];
}
