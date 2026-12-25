import type { HookOutcomeKind } from "./hook-outcome-kind.ts";
import type { ScannedOutcome } from "./scanned-outcome.ts";

export type HookOutcome =
  | { kind: HookOutcomeKind.Ran | HookOutcomeKind.Failed | HookOutcomeKind.NotScanned }
  | ScannedOutcome;
