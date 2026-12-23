import type { DiffLinesProps } from "./diff-lines-props.ts";

export function DiffLines({ text, added }: DiffLinesProps) {
  if (text === "") {
    return null;
  }
  return text
    .replace(/\n$/, "")
    .split("\n")
    .map((line, index) => (
      <span key={`${index}-${line}`} className={`diff-line ${added ? "added" : "removed"}`}>
        <span className="action-mark">{added ? "+ " : "- "}</span>
        {line}
      </span>
    ));
}
