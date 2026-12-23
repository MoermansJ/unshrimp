import type { ApprovalAnswerMessage } from "./approval-answer-message.ts";
import type { PromptMessage } from "./prompt-message.ts";
import type { StopMessage } from "./stop-message.ts";

export type ClientMessage = PromptMessage | ApprovalAnswerMessage | StopMessage;
