import { useState } from "react";

const FIRST_LINES = 500;

export function useFirstLines<Line>(lines: Line[]): { shown: Line[]; hiddenCount: number; showRest: () => void } {
  const [isWhole, setIsWhole] = useState(false);
  const shown = isWhole ? lines : lines.slice(0, FIRST_LINES);
  return { shown, hiddenCount: lines.length - shown.length, showRest: () => setIsWhole(true) };
}
