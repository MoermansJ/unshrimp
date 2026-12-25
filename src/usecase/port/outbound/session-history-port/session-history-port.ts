import type { PastExchange } from "../../../../domain/session/past-exchange.ts";
import type { SessionListing } from "../../../../domain/session/session-listing.ts";

export interface SessionHistoryPort {
  readonly projectFolder: string;
  list(): Promise<SessionListing[]>;
  read(sessionId: string): Promise<PastExchange[]>;
}
