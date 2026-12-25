import type { QuestionOption } from "./question-option.ts";

export interface Question {
  text: string;
  topic: string;
  options: QuestionOption[];
  allowsSeveral: boolean;
}
