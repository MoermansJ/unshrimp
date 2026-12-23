import { useMemo } from "react";
import { CommandOutcomeKind } from "../../domain/command/command-outcome-kind.ts";
import type { CommandOutcome } from "../../domain/command/command-outcome.ts";
import type { CommandBlockProps } from "./command-block-props.ts";
import { terminalText } from "./terminal-text.ts";

export function CommandBlock({ part }: CommandBlockProps) {
  const { command, output, outcome } = part;
  const text = useMemo(() => terminalText(output), [output]);

  return (
    <section className={`command-block ${stateOf(outcome)}`} aria-label="Command">
      <div className="command-head">
        <span className="command-line">
          <span className="action-mark">$ </span>
          {command}
        </span>
        <span className="command-state">{describe(outcome)}</span>
      </div>
      {text !== "" && <div className="command-output">{text}</div>}
    </section>
  );
}

function stateOf(outcome: CommandOutcome | undefined): string {
  if (outcome === undefined) {
    return "running";
  }
  if (outcome.kind === CommandOutcomeKind.Stopped) {
    return "stopped";
  }
  return outcome.exitCode === 0 ? "succeeded" : "failed";
}

function describe(outcome: CommandOutcome | undefined): string {
  if (outcome === undefined || outcome.kind === CommandOutcomeKind.Stopped) {
    return stateOf(outcome);
  }
  return outcome.exitCode === 0 ? "exit code 0" : `failed · exit code ${outcome.exitCode}`;
}
