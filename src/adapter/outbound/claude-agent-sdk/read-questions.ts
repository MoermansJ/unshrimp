import type { AskUserQuestionInput } from "@anthropic-ai/claude-agent-sdk/sdk-tools";
import type { Question } from "../../../domain/question/question.ts";

export function readQuestions(input: Record<string, unknown>): Question[] {
  const { questions } = input as unknown as AskUserQuestionInput;
  return questions.map(({ question, header, options, multiSelect }) => ({
    text: question,
    topic: header,
    options: options.map(({ label, description }) => ({ label, description })),
    allowsSeveral: multiSelect ?? false,
  }));
}
