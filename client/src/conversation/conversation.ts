import type { Exchange } from "./exchange.ts";
import type { SuggestedPrompt } from "./suggested-prompt.ts";

export interface Conversation {
  exchanges: Exchange[];
  draft: string;
  setAsideDraft?: string;
  suggestion?: SuggestedPrompt;
}
