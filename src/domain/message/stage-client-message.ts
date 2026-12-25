import type { HideStagesMessage } from "./hide-stages-message.ts";
import type { OpenStageDiffMessage } from "./open-stage-diff-message.ts";
import type { OpenStepMessage } from "./open-step-message.ts";
import type { ShowStagesMessage } from "./show-stages-message.ts";

export type StageClientMessage = ShowStagesMessage | HideStagesMessage | OpenStepMessage | OpenStageDiffMessage;
