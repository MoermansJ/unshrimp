import type { UseConversationResult } from "../../conversation/use-conversation-result.ts";

export interface SessionViewProps {
  conversation: UseConversationResult;
  hasKeys: boolean;
}
