import type { ClaudeQuery } from "./claude-query.ts";
import type { PromptInbox } from "./prompt-inbox.ts";

export interface RunningClaude {
  query: ClaudeQuery;
  inbox: PromptInbox;
  end: () => void;
}
