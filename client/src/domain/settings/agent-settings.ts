import type { EffortLevel } from "./effort-level.ts";
import type { ModelChoice } from "./model-choice.ts";

export interface AgentSettings {
  models: ModelChoice[];
  model: ModelChoice;
  effort?: EffortLevel;
  autoUnavailable?: string;
}
