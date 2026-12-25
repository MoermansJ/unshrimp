import type { MessageType } from "./message-type.ts";

export interface QuestionAnswerMessage {
  type: MessageType.QuestionAnswer;
  requestId: string;
  answers?: string[];
}
