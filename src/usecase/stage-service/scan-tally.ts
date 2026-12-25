import type { Finding } from "../port/outbound/scan-log-port/finding.ts";
import type { Scan } from "../port/outbound/scan-log-port/scan.ts";
import type { SessionEvent } from "../port/outbound/session-log-port/session-event.ts";
import { SessionEventKind } from "../port/outbound/session-log-port/session-event-kind.ts";
import type { ScanRun } from "./scan-run.ts";

export class ScanTally {
  readonly loose: Scan[];
  readonly runs: ScanRun[];
  private readonly byStep = new Map<string, Scan>();
  private readonly lastScanned = new Map<string, number>();
  private readonly newFindings = new Map<string, number>();

  constructor(kept: Scan[], events: SessionEvent[]) {
    for (const event of events) {
      if (event.kind === SessionEventKind.StepRan && event.reportedScan !== undefined) {
        this.byStep.set(event.id, event.reportedScan);
      }
    }
    for (const scan of kept) {
      if (scan.stepId !== undefined) {
        this.byStep.set(scan.stepId, scan);
      }
    }
    this.loose = kept.filter(({ stepId, runId }) => stepId === undefined && runId === undefined);
    this.runs = groupRuns(kept);
    this.countNew([...this.byStep.values(), ...this.loose, ...this.runs.flatMap(({ scans }) => scans)]);
  }

  isScannedSince(file: string, time: number): boolean {
    return (this.lastScanned.get(file) ?? -Infinity) >= time;
  }

  ofStep(stepId: string): Scan | undefined {
    return this.byStep.get(stepId);
  }

  newIn(scan: Scan): number {
    return this.newFindings.get(scan.id) ?? 0;
  }

  private countNew(scans: Scan[]): void {
    const previous = new Map<string, Finding[]>();
    for (const scan of scans.sort((one, other) => one.time - other.time)) {
      const known = [...(previous.get(scan.file) ?? [])];
      const added = scan.findings.filter((finding) => !takeSame(known, finding));
      this.newFindings.set(scan.id, added.length);
      previous.set(scan.file, scan.findings);
      this.lastScanned.set(scan.file, scan.time);
    }
  }
}

function groupRuns(kept: Scan[]): ScanRun[] {
  const runs = new Map<string, ScanRun>();
  for (const scan of kept) {
    if (scan.runId === undefined) {
      continue;
    }
    const run = runs.get(scan.runId);
    if (run === undefined) {
      runs.set(scan.runId, { id: scan.runId, sessionId: scan.sessionId, time: scan.time, scans: [scan] });
    } else {
      run.scans.push(scan);
    }
  }
  return [...runs.values()];
}

function takeSame(known: Finding[], { rule, text }: Finding): boolean {
  const index = known.findIndex((finding) => finding.rule === rule && finding.text === text);
  if (index !== -1) {
    known.splice(index, 1);
  }
  return index !== -1;
}
