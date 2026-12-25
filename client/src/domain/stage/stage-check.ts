import type { CheckResult } from "./check-result.ts";

export interface StageCheck {
  name: string;
  result: CheckResult;
}
