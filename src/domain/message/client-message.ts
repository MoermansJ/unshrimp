import type { ApprovalAnswerMessage } from "./approval-answer-message.ts";
import type { PromptMessage } from "./prompt-message.ts";
import type { StopMessage } from "./stop-message.ts";
import type { TakeBackMessage } from "./take-back-message.ts";
import type { QuestionAnswerMessage } from "./question-answer-message.ts";
import type { RunCommandMessage } from "./run-command-message.ts";
import type { MoveToBackgroundMessage } from "./move-to-background-message.ts";
import type { ChooseModeMessage } from "./choose-mode-message.ts";
import type { ChooseModelMessage } from "./choose-model-message.ts";
import type { ChooseEffortMessage } from "./choose-effort-message.ts";
import type { OpenSessionMessage } from "./open-session-message.ts";
import type { LeaveSessionMessage } from "./leave-session-message.ts";
import type { StageClientMessage } from "./stage-client-message.ts";

export type ClientMessage =
  | ApprovalAnswerMessage
  | PromptMessage
  | StopMessage
  | TakeBackMessage
  | QuestionAnswerMessage
  | RunCommandMessage
  | MoveToBackgroundMessage
  | ChooseModeMessage
  | ChooseModelMessage
  | ChooseEffortMessage
  | OpenSessionMessage
  | LeaveSessionMessage
  | StageClientMessage;
