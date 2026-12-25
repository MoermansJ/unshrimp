export interface WaitingRequest<Answer> {
  exchangeId: string;
  answer: (answer: Answer) => void;
}
