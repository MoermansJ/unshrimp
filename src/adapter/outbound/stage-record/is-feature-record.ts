import { CheckResult } from "../../../domain/stage/check-result.ts";
import type { FeatureRecord } from "../../../domain/stage/record/feature-record.ts";
import { StageStatus } from "../../../domain/stage/stage-status.ts";

type Fields = Record<string, unknown>;

export function isFeatureRecord(value: unknown): value is FeatureRecord {
  return isObject(value) && isText(value.feature) && Array.isArray(value.stages) && value.stages.every(isStageRecord);
}

function isStageRecord(value: unknown): boolean {
  return (
    isObject(value) &&
    [value.id, value.name, value.repository].every(isText) &&
    typeof value.isAdHoc === "boolean" &&
    isOneOf(value.status, StageStatus) &&
    isTime(value.startedAt) &&
    (value.finishedAt === undefined || isTime(value.finishedAt)) &&
    isTexts(value.startedFrom) &&
    isTexts(value.sessions) &&
    Array.isArray(value.checks) &&
    value.checks.every((check) => isObject(check) && isText(check.name) && isOneOf(check.result, CheckResult)) &&
    isObject(value.commits) &&
    isText(value.commits.before) &&
    (value.commits.after === undefined || isText(value.commits.after))
  );
}

function isObject(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isText(value: unknown): value is string {
  return typeof value === "string" && value !== "";
}

function isTexts(value: unknown): boolean {
  return Array.isArray(value) && value.every(isText);
}

function isTime(value: unknown): boolean {
  return isText(value) && !Number.isNaN(Date.parse(value));
}

function isOneOf(value: unknown, values: Record<string, string>): boolean {
  return Object.values(values).some((each) => each === value);
}
