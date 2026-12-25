import type { Question } from "../../../../domain/question/question.ts";

export type AskUser = (questions: Question[]) => Promise<string[] | undefined>;
