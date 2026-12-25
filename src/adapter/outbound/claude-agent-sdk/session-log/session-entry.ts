import type { StoredBlock } from "../history/stored-block.ts";
import type { HookAttachment } from "./hook-attachment.ts";
import type { QueuedMessage } from "./queued-message.ts";

export interface SessionEntry {
  type?: string;
  uuid?: string;
  timestamp?: string;
  isMeta?: boolean;
  isSidechain?: boolean;
  isCompactSummary?: boolean;
  rowSource?: string;
  origin?: { kind?: string };
  message?: { content?: string | StoredBlock[] };
  toolUseResult?: unknown;
  attachment?: HookAttachment | QueuedMessage;
}
