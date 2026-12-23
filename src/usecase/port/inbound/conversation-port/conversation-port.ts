export interface ConversationPort {
  handlePrompt(exchangeId: string, text: string): void;
  takeBack(exchangeId: string): Promise<void>;
  stop(exchangeId: string): void;
  answerApproval(requestId: string, approved: boolean): void;
  close(): void;
}
