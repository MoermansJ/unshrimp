import type { Exchange } from "./exchange.ts";

export interface UseConversationResult {
  exchanges: Exchange[];
  sendPrompt: (text: string) => void;
}
