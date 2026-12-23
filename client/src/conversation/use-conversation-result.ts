import type { Conversation } from "./conversation.ts";

export interface UseConversationResult extends Conversation {
  setDraft: (text: string) => void;
  sendInput: (text: string) => void;
  moveToBackground: (exchangeId: string) => void;
  takeBack: (exchangeId: string) => void;
  stop: (exchangeId: string) => void;
  answerApproval: (requestId: string, approved: boolean) => void;
  answerQuestion: (requestId: string, answers: string[] | undefined) => void;
  startReply: () => void;
  endReply: () => void;
}
