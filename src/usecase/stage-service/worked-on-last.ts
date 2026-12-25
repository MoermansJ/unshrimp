import type { FeatureRecord } from "../../domain/stage/record/feature-record.ts";

export function workedOnLast(records: FeatureRecord[]): FeatureRecord[] {
  return [...records].sort((one, other) => lastChange(other) - lastChange(one));
}

function lastChange({ stages }: FeatureRecord): number {
  return Math.max(0, ...stages.map(({ startedAt, finishedAt }) => Date.parse(finishedAt ?? startedAt)));
}
