const SUFFIX = ":scan";

export function scanStepId(stepId: string): string {
  return stepId + SUFFIX;
}

export function scannedStepId(stepId: string): string | undefined {
  return stepId.endsWith(SUFFIX) ? stepId.slice(0, -SUFFIX.length) : undefined;
}
