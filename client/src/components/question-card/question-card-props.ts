import type { Ref } from "react";
import type { QuestionPart } from "../../conversation/question-part.ts";
import type { QuestionCardHandle } from "./question-card-handle.ts";

export interface QuestionCardProps {
  ref?: Ref<QuestionCardHandle>;
  request: QuestionPart;
  isFirst: boolean;
  hasKeys: boolean;
  onType: () => void;
  onAnswer: (requestId: string, answers: string[] | undefined) => void;
}
