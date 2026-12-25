import { StageEntryKind } from "../../domain/stage/stage-entry-kind.ts";
import { FileChangeResult } from "../../domain/stage/step/file-change-result.ts";
import { HookOutcomeKind } from "../../domain/stage/step/hook-outcome-kind.ts";
import type { HookStep } from "../../domain/stage/step/hook-step.ts";
import type { Step } from "../../domain/stage/step/step.ts";
import { StepKind } from "../../domain/stage/step/step-kind.ts";
import type { Turn } from "../../domain/stage/turn.ts";
import type { Scan } from "../port/outbound/scan-log-port/scan.ts";
import type { MessageWritten } from "../port/outbound/session-log-port/message-written.ts";
import type { StepRan } from "../port/outbound/session-log-port/step-ran.ts";
import type { TurnNamed } from "../port/outbound/session-log-port/turn-named.ts";
import type { ScanRun } from "./scan-run.ts";
import type { ScanTally } from "./scan-tally.ts";
import { scanStepId } from "./scan-step-id.ts";

const CODE_FILE = /\.tsx?$/i;
const SCAN_HOOK = "ast-grep-scan";

export class TurnBuilder {
  violationCount = 0;
  isInterrupted = false;
  private readonly steps: Step[] = [];
  private readonly unscanned = new Map<string, { path: string; time: number }>();
  private title: string | undefined;
  private request: string | undefined;

  constructor(
    readonly message: MessageWritten,
    private readonly continuesMessage: boolean,
    private readonly scans: ScanTally,
  ) {}

  name({ title, request }: TurnNamed): void {
    this.title = title ?? this.title;
    this.request = request ?? this.request;
  }

  add({ id, step, time }: StepRan): void {
    this.steps.push(step);
    const scan = this.scans.ofStep(id);
    if (scan !== undefined) {
      this.addScans(id, [scan]);
    } else if (step.kind === StepKind.FileChange && step.result === FileChangeResult.Changed && CODE_FILE.test(step.path)) {
      this.unscanned.set(id, { path: step.path, time });
    }
  }

  addRun({ id, scans }: ScanRun): void {
    this.addScans(id, scans);
  }

  build(isCurrent: boolean): Turn {
    const { title, message, request, violationCount, continuesMessage, isInterrupted } = this;
    return {
      kind: StageEntryKind.Turn,
      id: message.id,
      title: title ?? message.text,
      message: message.text,
      continuesMessage,
      steps: isCurrent ? this.steps : this.steps.flatMap((step) => this.withMissingScan(step)),
      violationCount,
      ...(request !== undefined && { request }),
      isWaiting: isCurrent && request !== undefined,
      isInterrupted,
    };
  }

  private addScans(id: string, scans: [Scan, ...Scan[]]): void {
    const [{ hook, exitCode }] = scans;
    this.violationCount += scans.reduce((sum, scan) => sum + this.scans.newIn(scan), 0);
    this.steps.push({
      kind: StepKind.Hook,
      id: scanStepId(id),
      name: hook,
      outcome: {
        kind: HookOutcomeKind.Scanned,
        files: scans.map(({ file }) => file),
        violationCount: scans.reduce((sum, { findings }) => sum + findings.length, 0),
      },
      ...(exitCode !== undefined && { exitCode }),
    });
  }

  private withMissingScan(step: Step): Step[] {
    const change = this.unscanned.get(step.id);
    if (change === undefined || this.scans.isScannedSince(change.path, change.time)) {
      return [step];
    }
    const missing: HookStep = {
      kind: StepKind.Hook,
      id: scanStepId(step.id),
      name: SCAN_HOOK,
      outcome: { kind: HookOutcomeKind.NotScanned },
    };
    return [step, missing];
  }
}
