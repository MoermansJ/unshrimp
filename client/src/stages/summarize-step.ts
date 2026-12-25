import { CommandOutcomeKind } from "../domain/command/command-outcome-kind.ts";
import type { CommandOutcome } from "../domain/command/command-outcome.ts";
import { FileChangeResult } from "../domain/stage/step/file-change-result.ts";
import { HookOutcomeKind } from "../domain/stage/step/hook-outcome-kind.ts";
import type { HookOutcome } from "../domain/stage/step/hook-outcome.ts";
import { StepKind } from "../domain/stage/step/step-kind.ts";
import type { Step } from "../domain/stage/step/step.ts";
import { count } from "./count.ts";
import type { StepSummary } from "./step-summary.ts";
import { StepTone } from "./step-tone.ts";

export function summarizeStep(step: Step): StepSummary {
  switch (step.kind) {
    case StepKind.FileRead:
      return { name: "Read", subject: step.path, isHook: false, canOpen: false };
    case StepKind.FileChange: {
      const isChanged = step.result === FileChangeResult.Changed;
      return {
        name: "Change",
        subject: step.path,
        isHook: false,
        canOpen: isChanged,
        ...(!isChanged && { result: { text: step.result, tone: StepTone.Bad } }),
      };
    }
    case StepKind.Command:
      return {
        name: "Command",
        subject: step.command,
        isHook: false,
        canOpen: true,
        ...(step.outcome && { result: describeOutcome(step.outcome) }),
      };
    case StepKind.Hook:
      return {
        name: step.name,
        subject: step.outcome.kind === HookOutcomeKind.Scanned ? describeFiles(step.outcome.files) : "",
        isHook: true,
        canOpen: step.outcome.kind !== HookOutcomeKind.NotScanned,
        result: describeHook(step.outcome),
      };
    case StepKind.Other:
      return { name: step.tool, subject: step.subject, isHook: false, canOpen: false };
  }
}

function describeFiles(files: string[]): string {
  return files.length === 1 ? files.join("") : count(files.length, "file");
}

function describeOutcome(outcome: CommandOutcome): StepSummary["result"] {
  if (outcome.kind !== CommandOutcomeKind.Exited) {
    return { text: outcome.kind, tone: StepTone.Bad };
  }
  return { text: `exit ${outcome.exitCode}`, tone: outcome.exitCode === 0 ? StepTone.Good : StepTone.Bad };
}

function describeHook(outcome: HookOutcome): StepSummary["result"] {
  switch (outcome.kind) {
    case HookOutcomeKind.Ran:
      return undefined;
    case HookOutcomeKind.Failed:
      return { text: "failed", tone: StepTone.Bad };
    case HookOutcomeKind.NotScanned:
      return { text: "not scanned", tone: StepTone.Warning };
    case HookOutcomeKind.Scanned:
      return outcome.violationCount === 0
        ? { text: "no violations", tone: StepTone.Good }
        : { text: count(outcome.violationCount, "violation"), tone: StepTone.Bad };
  }
}
