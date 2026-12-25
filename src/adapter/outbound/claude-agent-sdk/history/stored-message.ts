import type { StoredBlock } from "./stored-block.ts";

export interface StoredMessage {
  type: string;
  uuid: string;
  message: { content: string | StoredBlock[] };
  parent_tool_use_id: string | null;
  timestamp?: string;
  isCompletedLocalCommand?: boolean;
}
