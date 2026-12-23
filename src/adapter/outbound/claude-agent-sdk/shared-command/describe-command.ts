import { stripVTControlCharacters } from "node:util";
import { CommandOutcomeKind } from "../../../../domain/command/command-outcome-kind.ts";
import type { CommandOutcome } from "../../../../domain/command/command-outcome.ts";
import type { SharedCommand } from "../../../../domain/command/shared-command.ts";

export const STILL_RUNNING =
  "This command is still running in the background. This is its output since the previous prompt.";
export const STOPPED_BY_USER = "The user stopped this command.";
const FULL_OUTPUT_LIMIT = 30_000;
const PREVIEW_LENGTH = 2_000;
const FAILED_OUTPUT_LIMIT = 10_000;

export function describeCommand(shared: SharedCommand, saveOutput: (output: string) => string): string[] {
  const { command, outcome } = shared;
  const output = stripVTControlCharacters(shared.output).replaceAll("\r\n", "\n").trimEnd();
  const hasFailed = outcome !== undefined && !(outcome.kind === CommandOutcomeKind.Exited && outcome.exitCode === 0);
  const shown = hasFailed ? withoutMiddle(output) : withinLimit(output, saveOutput);
  return [
    `<bash-input>${command}</bash-input>`,
    `<bash-stdout>${shown}</bash-stdout><bash-stderr>${describeOutcome(outcome)}</bash-stderr>`,
  ];
}

function describeOutcome(outcome: CommandOutcome | undefined): string {
  if (outcome === undefined) {
    return STILL_RUNNING;
  }
  if (outcome.kind === CommandOutcomeKind.Stopped) {
    return STOPPED_BY_USER;
  }
  return outcome.kind === CommandOutcomeKind.Ended || outcome.exitCode === 0 ? "" : `Exit code ${outcome.exitCode}`;
}

function withinLimit(output: string, saveOutput: (output: string) => string): string {
  if (output.length <= FULL_OUTPUT_LIMIT) {
    return output;
  }
  return [
    `Output too large (${output.length} characters). Full output saved to: ${saveOutput(output)}`,
    `Preview (first ${PREVIEW_LENGTH} characters):`,
    output.slice(0, PREVIEW_LENGTH),
  ].join("\n\n");
}

function withoutMiddle(output: string): string {
  if (output.length <= FAILED_OUTPUT_LIMIT) {
    return output;
  }
  const half = FAILED_OUTPUT_LIMIT / 2;
  const left = output.length - FAILED_OUTPUT_LIMIT;
  return `${output.slice(0, half)}\n\n... [${left} characters left out] ...\n\n${output.slice(-half)}`;
}
