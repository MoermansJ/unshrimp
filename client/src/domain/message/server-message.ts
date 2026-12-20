import type { ReplyChunkMessage } from "./reply-chunk-message.ts";
import type { ReplyCompleteMessage } from "./reply-complete-message.ts";
import type { ToolDeniedMessage } from "./tool-denied-message.ts";
import type { ErrorMessage } from "./error-message.ts";

export type ServerMessage =
  | ReplyChunkMessage
  | ReplyCompleteMessage
  | ToolDeniedMessage
  | ErrorMessage;
