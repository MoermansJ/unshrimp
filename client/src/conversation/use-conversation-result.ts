import type { Conversation } from "./conversation.ts";

export interface UseConversationResult extends Conversation {
  setDraft: (text: string) => void;
  sendPrompt: (text: string) => void;
  takeBack: (exchangeId: string) => void;
  stop: (exchangeId: string) => void;
  answerApproval: (requestId: string, approved: boolean) => void;
}
