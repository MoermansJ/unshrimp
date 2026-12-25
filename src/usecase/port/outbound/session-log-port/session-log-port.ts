import type { StepContent } from "../../../../domain/stage/step/step-content.ts";
import type { SessionEvent } from "./session-event.ts";

export interface SessionLogPort {
  read(sessionId: string): Promise<SessionEvent[] | undefined>;
  contentOf(sessionId: string, stepId: string): Promise<StepContent | undefined>;
}
