import type { ApprovalAnswerMessage } from "./approval-answer-message.ts";
import type { PromptMessage } from "./prompt-message.ts";
import type { StopMessage } from "./stop-message.ts";
import type { TakeBackMessage } from "./take-back-message.ts";

export type ClientMessage =
  | ApprovalAnswerMessage
  | PromptMessage
  | StopMessage
  | TakeBackMessage;
