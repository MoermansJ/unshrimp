import type { PastExchange } from "../session/past-exchange.ts";
import type { MessageType } from "./message-type.ts";

export interface SessionOpenedMessage {
  type: MessageType.SessionOpened;
  title?: string;
  history: PastExchange[];
}
