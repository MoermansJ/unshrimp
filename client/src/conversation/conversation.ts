import type { SessionListing } from "../domain/session/session-listing.ts";
import type { SessionSettings } from "../domain/settings/session-settings.ts";
import type { Exchange } from "./exchange.ts";
import type { OpenSession } from "./open-session.ts";
import type { SuggestedPrompt } from "./suggested-prompt.ts";

export interface Conversation {
  projectFolder?: string;
  sessions?: SessionListing[];
  session?: OpenSession;
  startProblem?: string;
  exchanges: Exchange[];
  draft: string;
  setAsideDraft?: string;
  settings?: SessionSettings;
  problem?: string;
  suggestion?: SuggestedPrompt;
}
