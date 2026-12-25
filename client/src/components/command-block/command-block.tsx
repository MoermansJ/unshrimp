import { useMemo, useState } from "react";
import { CommandOutcomeKind } from "../../domain/command/command-outcome-kind.ts";
import type { CommandOutcome } from "../../domain/command/command-outcome.ts";
import { IconName } from "../icon/icon-name.ts";
import { Icon } from "../icon/icon.tsx";
import type { CommandBlockProps } from "./command-block-props.ts";
import { terminalText } from "./terminal-text.ts";

export function CommandBlock({ part, startsOpen = false, isInBackground = false, children }: CommandBlockProps) {
  const { command, output, outcome } = part;
  const [isOpen, setIsOpen] = useState(startsOpen);
  const text = useMemo(() => (isOpen ? terminalText(output) : ""), [isOpen, output]);

  return (
    <section className={`command-block ${stateOf(outcome)}`} aria-label="Command">
      <div className="command-head">
        <button
          className="command-toggle"
          type="button"
          aria-expanded={isOpen}
          aria-label="Full command and output"
          onClick={() => setIsOpen(!isOpen)}
        >
          <Icon name={isOpen ? IconName.Open : IconName.Closed} />
        </button>
        <span className={isOpen ? "command-line" : "command-line cut"}>
          <span className="action-mark">$ </span>
          {command}
        </span>
        <span className="command-state">{isInBackground ? "running in the background" : describe(outcome)}</span>
      </div>
      {text !== "" && <div className="command-output">{text}</div>}
      {children && <div className="command-foot">{children}</div>}
    </section>
  );
}

function stateOf(outcome: CommandOutcome | undefined): string {
  if (outcome === undefined) {
    return "running";
  }
  if (outcome.kind !== CommandOutcomeKind.Exited) {
    return outcome.kind;
  }
  return outcome.exitCode === 0 ? "succeeded" : "failed";
}

function describe(outcome: CommandOutcome | undefined): string {
  if (outcome?.kind !== CommandOutcomeKind.Exited) {
    return stateOf(outcome);
  }
  return outcome.exitCode === 0 ? "exit code 0" : `failed · exit code ${outcome.exitCode}`;
}
