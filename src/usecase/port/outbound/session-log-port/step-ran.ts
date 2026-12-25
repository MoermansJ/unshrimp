import type { Step } from "../../../../domain/stage/step/step.ts";
import type { Scan } from "../scan-log-port/scan.ts";
import type { SessionEventKind } from "./session-event-kind.ts";

export interface StepRan {
  kind: SessionEventKind.StepRan;
  id: string;
  time: number;
  step: Step;
  reportedScan?: Scan;
}
