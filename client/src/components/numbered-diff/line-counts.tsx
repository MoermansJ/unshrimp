import type { LineCountsProps } from "./line-counts-props.ts";

export function LineCounts({ added, removed }: LineCountsProps) {
  return (
    <span className="step-result">
      <span className="good">+{added}</span> <span className="bad">−{removed}</span>
    </span>
  );
}
