import type { Ref } from "react";
import type { Exchange } from "../../conversation/exchange.ts";
import type { RequestPart } from "../../conversation/request-part.ts";
import type { QuestionCardHandle } from "../question-card/question-card-handle.ts";

export interface ExchangeListProps {
  exchanges: Exchange[];
  waiting: RequestPart[];
  questionRef: Ref<QuestionCardHandle>;
  hasQuestionKeys: boolean;
  onStop: (exchangeId: string) => void;
  onTakeBack: (exchangeId: string) => void;
  onType: () => void;
  onApproval: (requestId: string, approved: boolean) => void;
  onAnswer: (requestId: string, answers: string[] | undefined) => void;
}
