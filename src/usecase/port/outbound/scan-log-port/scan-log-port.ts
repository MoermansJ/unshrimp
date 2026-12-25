import type { Scan } from "./scan.ts";

export interface ScanLogPort {
  read(sessionIds: string[]): Promise<Scan[]>;
}
