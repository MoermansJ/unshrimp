import type { StepKind } from "./step-kind.ts";

export interface FileReadStep {
  kind: StepKind.FileRead;
  id: string;
  path: string;
}
