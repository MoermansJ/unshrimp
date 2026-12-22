import type { ApprovalAnswerMessage } from "./approval-answer-message.ts";
import type { PromptMessage } from "./prompt-message.ts";

export type ClientMessage = PromptMessage | ApprovalAnswerMessage;
