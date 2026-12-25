import type { EffortLevel } from "./effort-level.ts";

export interface ModelChoice {
  id: string;
  name: string;
  description: string;
  effortLevels: EffortLevel[];
}
