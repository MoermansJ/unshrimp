import type { StageCheck } from "../stage-check.ts";

export interface CheckRecord extends StageCheck {
  tree?: string;
}
