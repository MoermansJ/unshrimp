import type { StageDiffMessage } from "./stage-diff-message.ts";
import type { StageListMessage } from "./stage-list-message.ts";
import type { StepContentMessage } from "./step-content-message.ts";

export type StageServerMessage = StageListMessage | StepContentMessage | StageDiffMessage;
