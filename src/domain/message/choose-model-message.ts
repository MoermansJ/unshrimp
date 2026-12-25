import type { MessageType } from "./message-type.ts";

export interface ChooseModelMessage {
  type: MessageType.ChooseModel;
  model?: string;
}
