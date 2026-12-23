import { EffortLevel } from "../../domain/settings/effort-level.ts";

export const EFFORT_NAMES: Record<EffortLevel, string> = {
  [EffortLevel.Low]: "Low",
  [EffortLevel.Medium]: "Medium",
  [EffortLevel.High]: "High",
  [EffortLevel.ExtraHigh]: "Extra high",
  [EffortLevel.Max]: "Max",
};
