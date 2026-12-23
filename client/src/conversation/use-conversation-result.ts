import type { ApprovalMode } from "../domain/settings/approval-mode.ts";
import type { EffortLevel } from "../domain/settings/effort-level.ts";
import type { Conversation } from "./conversation.ts";

export interface UseConversationResult extends Conversation {
  openSession: (sessionId: string | undefined) => void;
  leaveSession: () => void;
  setDraft: (text: string) => void;
  sendInput: (text: string) => void;
  moveToBackground: (exchangeId: string) => void;
  takeBack: (exchangeId: string) => void;
  stop: (exchangeId: string) => void;
  answerApproval: (requestId: string, approved: boolean) => void;
  answerQuestion: (requestId: string, answers: string[] | undefined) => void;
  chooseMode: (mode: ApprovalMode) => void;
  chooseModel: (model: string | undefined) => void;
  chooseEffort: (effort: EffortLevel | undefined) => void;
  startReply: () => void;
  endReply: () => void;
}
