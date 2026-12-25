import { CheckResult } from "../../domain/stage/check-result.ts";
import type { StageRecord } from "../../domain/stage/record/stage-record.ts";
import type { StageCheck } from "../../domain/stage/stage-check.ts";
import { StageStatus } from "../../domain/stage/stage-status.ts";

export function judgeChecks({ status, checks }: StageRecord, currentTree: string | undefined): StageCheck[] {
  return checks.map(({ name, result, tree }) => {
    const isOutOfDate =
      status === StageStatus.Ongoing &&
      result === CheckResult.Passed &&
      tree !== undefined &&
      currentTree !== undefined &&
      tree !== currentTree;
    return { name, result: isOutOfDate ? CheckResult.OutOfDate : result };
  });
}

export function statusOf({ status, checks, commits, review }: StageRecord): StageStatus {
  const isDone =
    status === StageStatus.Finished &&
    checks.every(({ result }) => result === CheckResult.Passed) &&
    commits.after !== undefined &&
    review !== undefined;
  return isDone ? StageStatus.Finished : StageStatus.Ongoing;
}
