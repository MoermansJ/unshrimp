import type { ReplyEnding } from "./reply-ending.ts";

export interface ActiveReply {
  exchangeId: string;
  ending?: ReplyEnding;
}
