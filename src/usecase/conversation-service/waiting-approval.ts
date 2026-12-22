export interface WaitingApproval {
  exchangeId: string;
  answer: (approved: boolean) => void;
}
