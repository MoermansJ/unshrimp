import type { HookOutcomeKind } from "./hook-outcome-kind.ts";

export interface ScannedOutcome {
  kind: HookOutcomeKind.Scanned;
  files: string[];
  violationCount: number;
}
