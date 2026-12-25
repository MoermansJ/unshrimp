import type { Question } from "../../domain/question/question.ts";
import type { QuestionChoice } from "./question-choice.ts";

export function describeChoice(question: Question, { selected, ownText }: QuestionChoice): string {
  const labels = question.options.filter((_, index) => selected.includes(index)).map(({ label }) => label);
  return [...labels, ...(ownText === undefined ? [] : [ownText])].join(", ");
}
