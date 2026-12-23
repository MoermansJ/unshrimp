import type { SessionListing } from "../../domain/session/session-listing.ts";

export interface StartScreenProps {
  sessions: SessionListing[];
  problem?: string;
  onOpen: (sessionId: string | undefined) => void;
}
