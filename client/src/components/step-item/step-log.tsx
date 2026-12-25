import { useMemo } from "react";
import { useFirstLines } from "../../stages/use-first-lines.ts";
import { terminalText } from "../command-block/terminal-text.ts";
import { RestButton } from "../rest-button/rest-button.tsx";
import type { StepLogProps } from "./step-log-props.ts";

export function StepLog({ text }: StepLogProps) {
  const lines = useMemo(() => terminalText(text).split("\n"), [text]);
  const { shown, hiddenCount, showRest } = useFirstLines(lines);

  if (lines.join("") === "") {
    return <span className="action-mark">No output.</span>;
  }
  return (
    <>
      <div>{shown.join("\n")}</div>
      <RestButton hiddenCount={hiddenCount} onShow={showRest} />
    </>
  );
}
