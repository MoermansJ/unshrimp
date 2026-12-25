import { CheckResult } from "../../domain/stage/check-result.ts";
import type { StageRecord } from "../../domain/stage/record/stage-record.ts";
import { StageStatus } from "../../domain/stage/stage-status.ts";
import { FileChangeResult } from "../../domain/stage/step/file-change-result.ts";
import { StepKind } from "../../domain/stage/step/step-kind.ts";
import type { Scan } from "../port/outbound/scan-log-port/scan.ts";
import { SessionEventKind } from "../port/outbound/session-log-port/session-event-kind.ts";
import type { SessionEvent } from "../port/outbound/session-log-port/session-event.ts";

export const at = (seconds: number): number => Date.parse("2026-12-25T10:00:00Z") + seconds * 1000;

export function stageOf(id: string, start: number, end?: number, changes: Partial<StageRecord> = {}): StageRecord {
  const isFinished = end !== undefined;
  return {
    id,
    name: id,
    isAdHoc: false,
    status: isFinished ? StageStatus.Finished : StageStatus.Ongoing,
    repository: "shop",
    startedFrom: [],
    startedAt: new Date(at(start)).toISOString(),
    ...(isFinished && { finishedAt: new Date(at(end)).toISOString(), review: { sessionId: "s1", turnId: "m1" } }),
    checks: [{ name: "Tests", result: CheckResult.Passed, tree: "t1" }],
    sessions: ["s1"],
    commits: { before: "a1b2c3d", ...(isFinished && { after: "b2c3d4e" }) },
    ...changes,
  };
}

export function messageAt(seconds: number, text: string, id = `m${seconds}`): SessionEvent {
  return { kind: SessionEventKind.MessageWritten, id, time: at(seconds), text };
}

export function commandAt(seconds: number, command: string, id = `c${seconds}`): SessionEvent {
  return { kind: SessionEventKind.StepRan, id, time: at(seconds), step: { kind: StepKind.Command, id, command } };
}

export function changeAt(seconds: number, path = "price.ts", reportedScan?: Scan): SessionEvent {
  const id = `f${seconds}`;
  return {
    kind: SessionEventKind.StepRan,
    id,
    time: at(seconds),
    step: { kind: StepKind.FileChange, id, path, result: FileChangeResult.Changed, added: 1, removed: 0 },
    ...(reportedScan && { reportedScan }),
  };
}

export function nameAt(seconds: number, stageId: string, title?: string, request?: string): SessionEvent {
  const id = `n${seconds}`;
  return { kind: SessionEventKind.TurnNamed, id, time: at(seconds), stageId, title, request };
}

export function runAt(seconds: number, files: Record<string, string[]>): Scan[] {
  return Object.entries(files).map(([file, texts]) =>
    scanAt(seconds, texts, { id: `scan${seconds}-${file}`, stepId: undefined, runId: `r${seconds}`, file }),
  );
}

export function scanAt(seconds: number, texts: string[], changes: Partial<Scan> = {}): Scan {
  return {
    id: `scan${seconds}`,
    hook: "ast-grep-scan",
    sessionId: "s1",
    stepId: `f${seconds}`,
    time: at(seconds),
    file: "price.ts",
    findings: texts.map((text) => ({ rule: "no-comments", text })),
    ...changes,
  };
}
