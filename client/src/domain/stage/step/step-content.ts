import type { DiffContent } from "./diff-content.ts";
import type { LogContent } from "./log-content.ts";
import type { UnavailableContent } from "./unavailable-content.ts";

export type StepContent = DiffContent | LogContent | UnavailableContent;
