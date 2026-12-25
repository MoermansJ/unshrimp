import { useMemo } from "react";
import { DiffLineKind } from "../../domain/stage/diff/diff-line-kind.ts";
import type { DiffLine } from "../../domain/stage/diff/diff-line.ts";
import { useFirstLines } from "../../stages/use-first-lines.ts";
import { RestButton } from "../rest-button/rest-button.tsx";
import type { NumberedDiffProps } from "./numbered-diff-props.ts";

const MARKS = { [DiffLineKind.Added]: "+", [DiffLineKind.Removed]: "−", [DiffLineKind.Unchanged]: " " };
const NUMBER_WIDTH = 6;

export function NumberedDiff({ hunks }: NumberedDiffProps) {
  const lines = useMemo(
    () => hunks.flatMap((hunk, index) => hunk.lines.map((line, at) => ({ line, startsHunk: index > 0 && at === 0 }))),
    [hunks],
  );
  const { shown, hiddenCount, showRest } = useFirstLines(lines);

  if (lines.length === 0) {
    return <div className="step-log action-mark">No lines changed.</div>;
  }
  return (
    <div className="numbered-diff" role="region" aria-label="Diff" tabIndex={0}>
      <div className="numbered-lines">
        {shown.map(({ line, startsHunk }, index) => (
          <span
            key={index}
            className={`diff-line ${line.kind} ${startsHunk ? "starts-hunk" : ""}`}
            data-numbers={numbersOf(line)}
          >
            {MARKS[line.kind]} {line.text}
          </span>
        ))}
      </div>
      <RestButton hiddenCount={hiddenCount} onShow={showRest} />
    </div>
  );
}

function numbersOf({ oldNumber, newNumber }: DiffLine): string {
  return [oldNumber, newNumber].map((number) => String(number ?? "").padStart(NUMBER_WIDTH)).join("");
}
