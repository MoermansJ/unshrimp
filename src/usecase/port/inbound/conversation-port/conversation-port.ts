import type { ApprovalMode } from "../../../../domain/settings/approval-mode.ts";
import type { EffortLevel } from "../../../../domain/settings/effort-level.ts";

export interface ConversationPort {
  handlePrompt(exchangeId: string, text: string): void;
  runCommand(exchangeId: string, command: string): void;
  moveToBackground(exchangeId: string): void;
  takeBack(exchangeId: string): Promise<void>;
  stop(exchangeId: string): void;
  answerApproval(requestId: string, approved: boolean): void;
  answerQuestion(requestId: string, answers: string[] | undefined): void;
  chooseMode(mode: ApprovalMode): Promise<void>;
  chooseModel(model: string | undefined): Promise<void>;
  chooseEffort(effort: EffortLevel | undefined): Promise<void>;
  close(): void;
}
