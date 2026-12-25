import { getSessionMessages, listSessions } from "@anthropic-ai/claude-agent-sdk";
import type { PastExchange } from "../../../../domain/session/past-exchange.ts";
import type { SessionListing } from "../../../../domain/session/session-listing.ts";
import type { SessionHistoryPort } from "../../../../usecase/port/outbound/session-history-port/session-history-port.ts";
import { readHistory } from "./read-history.ts";
import type { StoredMessage } from "./stored-message.ts";

const LISTED_SESSIONS = 100;

export class ClaudeSessionHistory implements SessionHistoryPort {
  constructor(readonly projectFolder: string) {}

  async list(): Promise<SessionListing[]> {
    const sessions = await listSessions({ dir: this.projectFolder, includeWorktrees: false, limit: LISTED_SESSIONS });
    return sessions
      .map(({ sessionId, summary, lastModified }) => ({ id: sessionId, title: summary, lastUsedAt: lastModified }))
      .sort((one, other) => other.lastUsedAt - one.lastUsedAt);
  }

  async read(sessionId: string): Promise<PastExchange[]> {
    const messages = await getSessionMessages(sessionId, { dir: this.projectFolder });
    if (messages.length === 0) {
      throw new Error("The session has no messages");
    }
    return readHistory(messages as StoredMessage[]);
  }
}
