import type { SessionSettings } from "../domain/settings/session-settings.ts";
import type { Exchange } from "./exchange.ts";
import type { SuggestedPrompt } from "./suggested-prompt.ts";

export interface Conversation {
  exchanges: Exchange[];
  draft: string;
  setAsideDraft?: string;
  settings?: SessionSettings;
  problem?: string;
  suggestion?: SuggestedPrompt;
}
