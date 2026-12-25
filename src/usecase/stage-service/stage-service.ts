import { MessageType } from "../../domain/message/message-type.ts";
import type { StageListMessage } from "../../domain/message/stage-list-message.ts";
import { StageDiffKind } from "../../domain/stage/diff/stage-diff-kind.ts";
import type { FeatureRecord } from "../../domain/stage/record/feature-record.ts";
import type { StageRecord } from "../../domain/stage/record/stage-record.ts";
import type { StageDetails } from "../../domain/stage/stage-details.ts";
import type { StageEntry } from "../../domain/stage/stage-entry.ts";
import { StageEntryKind } from "../../domain/stage/stage-entry-kind.ts";
import { StageStatus } from "../../domain/stage/stage-status.ts";
import type { StageSummary } from "../../domain/stage/stage-summary.ts";
import type { StepContent } from "../../domain/stage/step/step-content.ts";
import { StepContentKind } from "../../domain/stage/step/step-content-kind.ts";
import type { StagePort } from "../port/inbound/stage-port/stage-port.ts";
import type { PagePort } from "../port/outbound/page-port/page-port.ts";
import type { RepositoryPort } from "../port/outbound/repository-port/repository-port.ts";
import type { ScanLogPort } from "../port/outbound/scan-log-port/scan-log-port.ts";
import type { SessionLogPort } from "../port/outbound/session-log-port/session-log-port.ts";
import type { StageRecordPort } from "../port/outbound/stage-record-port/stage-record-port.ts";
import { judgeChecks, statusOf } from "./judge-checks.ts";
import { mergeLogs } from "./merge-logs.ts";
import { ScanTally } from "./scan-tally.ts";
import { scannedStepId } from "./scan-step-id.ts";
import type { SessionLog } from "./session-log.ts";
import type { ShownStage } from "./shown-stage.ts";
import { stageEntries } from "./stage-entries.ts";
import { workedOnLast } from "./worked-on-last.ts";

const REFRESH_MS = 2000;

export class StageService implements StagePort {
  private shown: ShownStage | undefined;
  private timer: NodeJS.Timeout | undefined;

  constructor(
    private readonly records: StageRecordPort,
    private readonly sessions: SessionLogPort,
    private readonly scans: ScanLogPort,
    private readonly repositories: RepositoryPort,
    private readonly page: PagePort,
    private readonly refreshMs = REFRESH_MS,
  ) {}

  async show(feature: string | undefined, stageId: string | undefined): Promise<void> {
    this.hide();
    const shown: ShownStage = { feature, stageId };
    this.shown = shown;
    await this.refresh(shown);
  }

  hide(): void {
    this.shown = undefined;
    clearTimeout(this.timer);
  }

  async openStep(feature: string, stageId: string, stepId: string): Promise<void> {
    const stage = await this.find(feature, stageId);
    const content = (stage && (await this.contentOf(stage, stepId).catch(() => undefined))) ?? {
      kind: StepContentKind.Unavailable,
    };
    this.page.send({ type: MessageType.StepContent, feature, stageId, stepId, content });
  }

  async openDiff(feature: string, stageId: string): Promise<void> {
    const stage = await this.find(feature, stageId);
    const diff = (stage && (await this.repositories.diff(stage.repository, stage.commits).catch(() => undefined))) ?? {
      kind: StageDiffKind.CommitMissing,
    };
    this.page.send({ type: MessageType.StageDiff, feature, stageId, diff });
  }

  private async refresh(shown: ShownStage): Promise<void> {
    const message = await this.read(shown).catch(() => undefined);
    if (this.shown !== shown) {
      return;
    }
    if (message !== undefined) {
      shown.feature = message.feature;
      shown.stageId = message.selected?.id;
      const text = JSON.stringify(message);
      if (text !== shown.sent) {
        shown.sent = text;
        this.page.send(message);
      }
    }
    this.timer = setTimeout(() => void this.refresh(shown), this.refreshMs);
    this.timer.unref();
  }

  private async read({ feature, stageId }: ShownStage): Promise<StageListMessage> {
    const { records, unreadable } = await this.records.read();
    const newestFirst = workedOnLast(records);
    const record = newestFirst.find((each) => each.feature === feature) ?? newestFirst[0];
    const list = {
      type: MessageType.StageList,
      features: newestFirst.map((each) => each.feature),
      unreadableRecords: unreadable,
    } as const;
    if (record === undefined) {
      return { ...list, stages: [] };
    }
    const entries = await this.readEntries(record);
    const stages = record.stages.map((stage) => summarize(stage, entries.get(stage.id) ?? []));
    const selected =
      record.stages.find(({ id }) => id === stageId) ??
      record.stages.filter((stage) => statusOf(stage) === StageStatus.Ongoing).at(-1) ??
      record.stages.at(-1);
    return {
      ...list,
      feature: record.feature,
      stages,
      ...(selected && { selected: await this.describe(selected, entries.get(selected.id) ?? []) }),
    };
  }

  private async readEntries({ stages }: FeatureRecord): Promise<Map<string, StageEntry[]>> {
    const sessionIds = [...new Set(stages.flatMap(({ sessions }) => sessions))];
    const [kept, ...logs] = await Promise.all([
      this.scans.read(sessionIds).catch(() => []),
      ...sessionIds.map(
        async (sessionId): Promise<SessionLog> => ({
          sessionId,
          events: await this.sessions.read(sessionId).catch(() => undefined),
        }),
      ),
    ]);
    const scans = new ScanTally(kept, mergeLogs(logs));
    return new Map(
      stages.map((stage) => {
        const own = stage.sessions.flatMap((id) => logs.filter(({ sessionId }) => sessionId === id));
        const others = stages.filter((each) => each !== stage);
        return [stage.id, stageEntries(stage, others, own, scans)];
      }),
    );
  }

  private async describe(stage: StageRecord, entries: StageEntry[]): Promise<StageDetails> {
    const { repository, scope, checks, commits, startedFrom } = stage;
    const isRepositoryFound = await this.repositories.isFound(repository).catch(() => false);
    const needsTree = isRepositoryFound && stage.status === StageStatus.Ongoing && checks.some(({ tree }) => tree !== undefined);
    const tree = needsTree ? await this.repositories.currentTree(repository, scope).catch(() => undefined) : undefined;
    return {
      ...summarize(stage, entries),
      checks: judgeChecks(stage, tree),
      repository,
      isRepositoryFound,
      commits,
      startedFrom,
      entries,
    };
  }

  private async find(feature: string, stageId: string): Promise<StageRecord | undefined> {
    const { records } = await this.records.read().catch(() => ({ records: [] as FeatureRecord[] }));
    return records.find((each) => each.feature === feature)?.stages.find(({ id }) => id === stageId);
  }

  private async contentOf({ sessions }: StageRecord, stepId: string): Promise<StepContent | undefined> {
    const scanned = scannedStepId(stepId);
    if (scanned !== undefined) {
      const scans = await this.scans.read(sessions).catch(() => []);
      const kept = scans.find(({ stepId, runId, log }) => [stepId, runId].includes(scanned) && log !== undefined);
      if (kept?.log !== undefined) {
        return { kind: StepContentKind.Log, text: kept.log };
      }
    }
    for (const sessionId of sessions) {
      const content = await this.sessions.contentOf(sessionId, stepId);
      if (content !== undefined) {
        return content;
      }
    }
    return undefined;
  }
}

function summarize(stage: StageRecord, entries: StageEntry[]): StageSummary {
  const turns = entries.filter((entry) => entry.kind === StageEntryKind.Turn);
  return {
    id: stage.id,
    name: stage.name,
    isAdHoc: stage.isAdHoc,
    status: statusOf(stage),
    needsReviewer: turns.some(({ isWaiting }) => isWaiting),
    turnCount: turns.length,
    violationCount: turns.reduce((sum, turn) => sum + turn.violationCount, 0),
  };
}
