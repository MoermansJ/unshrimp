import { MessageType } from "./message-type.ts";

export interface PromptMessage {
  type: MessageType.Prompt;
  exchangeId: string;
  text: string;
}
