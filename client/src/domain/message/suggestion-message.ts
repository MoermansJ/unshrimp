import type { MessageType } from "./message-type.ts";

export interface SuggestionMessage {
  type: MessageType.Suggestion;
  exchangeId: string;
  text: string;
}
