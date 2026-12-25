import type { Question } from "../domain/question/question.ts";
import type { ExchangePartKind } from "./exchange-part-kind.ts";
import type { QuestionStatus } from "./question-status.ts";

export interface QuestionPart {
  kind: ExchangePartKind.Question;
  requestId: string;
  questions: Question[];
  answers: string[];
  status: QuestionStatus;
}
