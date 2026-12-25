import type { StoredBlock } from "../history/stored-block.ts";

export interface QueuedMessage {
  type: "queued_command";
  prompt?: string | StoredBlock[];
  source_uuid?: string;
  commandMode?: string;
  isMeta?: boolean;
  origin?: { kind?: string };
}
