import type { Question } from "../question/question.ts";
import type { MessageType } from "./message-type.ts";

export interface QuestionRequestMessage {
  type: MessageType.QuestionRequest;
  exchangeId: string;
  requestId: string;
  questions: Question[];
}
