import type { MessageType } from "./message-type.ts";

export interface ApprovalAnswerMessage {
  type: MessageType.ApprovalAnswer;
  requestId: string;
  approved: boolean;
}
