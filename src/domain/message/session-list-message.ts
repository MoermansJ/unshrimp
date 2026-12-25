import type { SessionListing } from "../session/session-listing.ts";
import type { MessageType } from "./message-type.ts";

export interface SessionListMessage {
  type: MessageType.SessionList;
  projectFolder: string;
  sessions: SessionListing[];
}
