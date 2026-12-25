import type { StageRecord } from "../../domain/stage/record/stage-record.ts";
import type { StageEntry } from "../../domain/stage/stage-entry.ts";
import { StageEntryKind } from "../../domain/stage/stage-entry-kind.ts";
import { StageStatus } from "../../domain/stage/stage-status.ts";
import type { MessageWritten } from "../port/outbound/session-log-port/message-written.ts";
import { SessionEventKind } from "../port/outbound/session-log-port/session-event-kind.ts";
import { mergeLogs } from "./merge-logs.ts";
import type { ScanTally } from "./scan-tally.ts";
import type { SessionLog } from "./session-log.ts";
import { TurnBuilder } from "./turn-builder.ts";

export function stageEntries(
  stage: StageRecord,
  others: StageRecord[],
  logs: SessionLog[],
  scans: ScanTally,
): StageEntry[] {
  const turns = buildTurns(stage, others, logs, scans);
  const newest = turns.at(-1);
  const isOngoing = stage.status === StageStatus.Ongoing;
  const entries: StageEntry[] = turns.map((turn) => turn.build(isOngoing && turn === newest));
  for (const [index, { sessionId, events }] of logs.entries()) {
    if (events === undefined) {
      const later = new Set(logs.slice(index + 1).flatMap((log) => log.events ?? []).map(({ id }) => id));
      const next = entries.findIndex((entry) => entry.kind === StageEntryKind.Turn && later.has(entry.id));
      entries.splice(next === -1 ? entries.length : next, 0, { kind: StageEntryKind.MissingSession, sessionId });
    }
  }
  return entries;
}

function buildTurns(stage: StageRecord, others: StageRecord[], logs: SessionLog[], scans: ScanTally): TurnBuilder[] {
  const start = Date.parse(stage.startedAt);
  const end = stage.finishedAt === undefined ? Infinity : Date.parse(stage.finishedAt);
  const isInStage = (time: number) => time >= start && time < end;
  const sessionIds = new Set(logs.map(({ sessionId }) => sessionId));
  const looseScans = scans.loose.filter(({ time, sessionId }) => isInStage(time) && sessionIds.has(sessionId));
  const turns: TurnBuilder[] = [];
  let message: MessageWritten | undefined;
  let turn: TurnBuilder | undefined;

  const open = (): TurnBuilder | undefined => {
    if (turn === undefined && message !== undefined) {
      turn = new TurnBuilder(message, wasInAnotherStage(message, start, others), scans);
      turns.push(turn);
    }
    return turn;
  };

  const runs = scans.runs.filter(({ sessionId }) => sessionIds.has(sessionId));
  for (const event of [...mergeLogs(logs), ...runs].sort((one, other) => one.time - other.time)) {
    if ("scans" in event) {
      if (isInStage(event.time)) {
        open()?.addRun(event);
      }
      continue;
    }
    switch (event.kind) {
      case SessionEventKind.MessageWritten:
        message = event;
        turn = undefined;
        if (isInStage(event.time)) {
          open();
        }
        break;
      case SessionEventKind.StepRan:
        if (isInStage(event.time)) {
          open()?.add(event);
        }
        break;
      case SessionEventKind.TurnNamed:
        if (event.stageId === stage.id) {
          open()?.name(event);
        }
        break;
      case SessionEventKind.Interrupted:
        if (turn !== undefined && isInStage(event.time)) {
          turn.isInterrupted = true;
        }
        break;
    }
  }
  for (const scan of looseScans) {
    const scanned = turns.filter(({ message: { time } }) => time <= scan.time).at(-1);
    if (scanned !== undefined) {
      scanned.violationCount += scans.newIn(scan);
    }
  }
  return turns;
}

function wasInAnotherStage(message: MessageWritten, start: number, others: StageRecord[]): boolean {
  return others.some(({ finishedAt }) => {
    const end = finishedAt === undefined ? Infinity : Date.parse(finishedAt);
    return end > message.time && end <= start;
  });
}
