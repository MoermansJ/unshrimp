import { StageEntryKind } from "../../domain/stage/stage-entry-kind.ts";
import { FileChangeResult } from "../../domain/stage/step/file-change-result.ts";
import { HookOutcomeKind } from "../../domain/stage/step/hook-outcome-kind.ts";
import type { HookOutcome } from "../../domain/stage/step/hook-outcome.ts";
import type { Step } from "../../domain/stage/step/step.ts";
import { StepKind } from "../../domain/stage/step/step-kind.ts";
import type { Turn } from "../../domain/stage/turn.ts";
import type { MessageWritten } from "../port/outbound/session-log-port/message-written.ts";
import type { StepRan } from "../port/outbound/session-log-port/step-ran.ts";
import type { TurnNamed } from "../port/outbound/session-log-port/turn-named.ts";
import type { ScanTally } from "./scan-tally.ts";
import { scanStepId } from "./scan-step-id.ts";

const CODE_FILE = /\.tsx?$/i;
const SCAN_HOOK = "ast-grep-scan";

export class TurnBuilder {
  violationCount = 0;
  isInterrupted = false;
  private readonly steps: Step[] = [];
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

  add({ id, step }: StepRan): void {
    this.steps.push(step);
    const scan = this.scans.ofStep(id);
    const isChangedCode =
      step.kind === StepKind.FileChange && step.result === FileChangeResult.Changed && CODE_FILE.test(step.path);
    if (scan !== undefined) {
      this.violationCount += this.scans.newIn(scan);
      this.addHook(id, scan.hook, { kind: HookOutcomeKind.Scanned, violationCount: scan.findings.length });
    } else if (isChangedCode) {
      this.addHook(id, SCAN_HOOK, { kind: HookOutcomeKind.NotScanned });
    }
  }

  build(mayWait: boolean): Turn {
    const { title, message, request, steps, violationCount, continuesMessage, isInterrupted } = this;
    return {
      kind: StageEntryKind.Turn,
      id: message.id,
      title: title ?? message.text,
      message: message.text,
      continuesMessage,
      steps,
      violationCount,
      ...(request !== undefined && { request }),
      isWaiting: mayWait && request !== undefined,
      isInterrupted,
    };
  }

  private addHook(stepId: string, name: string, outcome: HookOutcome): void {
    this.steps.push({ kind: StepKind.Hook, id: scanStepId(stepId), name, outcome });
  }
}
