import { MessageType } from "../../domain/message/message-type.ts";
import type { ConversationPort } from "../port/inbound/conversation-port/conversation-port.ts";
import type { SessionPort } from "../port/inbound/session-port/session-port.ts";
import type { PagePort } from "../port/outbound/page-port/page-port.ts";
import type { SessionHistoryPort } from "../port/outbound/session-history-port/session-history-port.ts";

export class SessionService implements SessionPort {
  private current: ConversationPort | undefined;
  private latestChoice = 0;
  private isClosed = false;

  constructor(
    private readonly history: SessionHistoryPort,
    private readonly openConversation: (sessionId: string | undefined) => ConversationPort,
    private readonly page: PagePort,
  ) {}

  get conversation(): ConversationPort | undefined {
    return this.current;
  }

  async showList(): Promise<void> {
    const sessions = await this.history.list().catch(() => []);
    if (!this.isClosed) {
      this.page.send({ type: MessageType.SessionList, projectFolder: this.history.projectFolder, sessions });
    }
  }

  async open(sessionId: string | undefined): Promise<void> {
    this.endConversation();
    const choice = this.latestChoice;
    try {
      const history = sessionId === undefined ? [] : await this.history.read(sessionId);
      const title = sessionId === undefined ? undefined : await this.titleOf(sessionId);
      if (choice !== this.latestChoice) {
        return;
      }
      this.page.send({ type: MessageType.SessionOpened, ...(title && { title }), history });
      this.current = this.openConversation(sessionId);
    } catch {
      if (choice === this.latestChoice) {
        this.page.send({ type: MessageType.SessionUnreadable, message: "This session cannot be read." });
        await this.showList();
      }
    }
  }

  async leave(): Promise<void> {
    this.endConversation();
    await this.showList();
  }

  close(): void {
    this.isClosed = true;
    this.endConversation();
  }

  private async titleOf(sessionId: string): Promise<string | undefined> {
    return (await this.history.list()).find(({ id }) => id === sessionId)?.title;
  }

  private endConversation(): void {
    this.latestChoice += 1;
    this.current?.close();
    this.current = undefined;
  }
}
