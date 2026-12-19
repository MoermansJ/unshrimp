import { MessageType } from "./message-type.ts";

export interface ReplyChunkMessage {
  type: MessageType.ReplyChunk;
  exchangeId: string;
  text: string;
}
