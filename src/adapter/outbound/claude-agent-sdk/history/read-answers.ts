import type { Question } from "../../../../domain/question/question.ts";

export function readAnswers(questions: Question[], result: string): string[] {
  const starts = questions.map(({ text }) => result.indexOf(`"${text}"="`));
  return questions.map(({ text }, index) => {
    const start = starts[index] ?? -1;
    if (start < 0) {
      return "";
    }
    const next = starts.find((each) => each > start);
    const answer = result.slice(start + `"${text}"="`.length, next);
    return answer.slice(0, answer.lastIndexOf('"'));
  });
}
