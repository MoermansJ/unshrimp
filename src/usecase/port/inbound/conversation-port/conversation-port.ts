export interface ConversationPort {
  handlePrompt(exchangeId: string, text: string): Promise<void>;
  answerApproval(requestId: string, approved: boolean): void;
  close(): void;
}
