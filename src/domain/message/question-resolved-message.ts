import type { MessageType } from "./message-type.ts";

export interface QuestionResolvedMessage {
  type: MessageType.QuestionResolved;
  exchangeId: string;
  requestId: string;
  answers?: string[];
}
