import type { DiffLineKind } from "./diff-line-kind.ts";

export interface DiffLine {
  kind: DiffLineKind;
  text: string;
  oldNumber?: number;
  newNumber?: number;
}
