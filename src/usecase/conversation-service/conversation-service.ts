import { randomUUID } from "node:crypto";
import type { ApprovalAction } from "../../domain/approval/approval-action.ts";
import { MessageType } from "../../domain/message/message-type.ts";
import type { ServerMessage } from "../../domain/message/server-message.ts";
import type { ConversationPort } from "../port/inbound/conversation-port/conversation-port.ts";
import type { AgentPort } from "../port/outbound/agent-port/agent-port.ts";
import type { PagePort } from "../port/outbound/page-port/page-port.ts";
import { AgentEventKind } from "../port/outbound/agent-event/agent-event-kind.ts";
import type { WaitingApproval } from "./waiting-approval.ts";

export class ConversationService implements ConversationPort {
  private readonly closing = new AbortController();
  private readonly waitingApprovals = new Map<string, WaitingApproval>();
  private lastPrompt: Promise<void> = Promise.resolve();
  private activeExchangeId: string | undefined;
  private declined = false;

  constructor(
    private readonly agent: AgentPort,
    private readonly page: PagePort,
  ) {}

  handlePrompt(exchangeId: string, text: string): Promise<void> {
    this.lastPrompt = this.lastPrompt.then(() => this.runPrompt(exchangeId, text));
    return this.lastPrompt;
  }

  answerApproval(requestId: string, approved: boolean): void {
    if (!this.waitingApprovals.has(requestId)) {
      const message = "there is no request waiting for this answer";
      this.send({ type: MessageType.Error, exchangeId: "", message });
      return;
    }
    if (approved) {
      this.settleApproval(requestId, true);
      return;
    }
    this.declined = true;
    this.declineWaitingApprovals();
  }

  close(): void {
    this.closing.abort();
    this.declineWaitingApprovals();
  }

  private async runPrompt(exchangeId: string, text: string): Promise<void> {
    if (this.closing.signal.aborted) {
      return;
    }
    this.activeExchangeId = exchangeId;
    this.declined = false;
    const ending = await this.streamReply(exchangeId, text);
    this.activeExchangeId = undefined;
    this.declineWaitingApprovals();
    this.send(this.declined ? { type: MessageType.ReplyComplete, exchangeId } : ending);
  }

  private async streamReply(exchangeId: string, text: string): Promise<ServerMessage> {
    const requestApproval = (action: ApprovalAction) => this.requestApproval(exchangeId, action);
    let failure = "Claude stopped before finishing its reply.";
    try {
      for await (const event of this.agent.sendPrompt(text, requestApproval, this.closing.signal)) {
        if (this.closing.signal.aborted) {
          break;
        }
        switch (event.kind) {
          case AgentEventKind.Chunk:
            if (!this.declined) {
              this.send({ type: MessageType.ReplyChunk, exchangeId, text: event.text });
            }
            break;
          case AgentEventKind.Complete:
            return { type: MessageType.ReplyComplete, exchangeId };
          case AgentEventKind.ToolDenied:
            if (!this.declined) {
              this.send({ type: MessageType.ToolDenied, exchangeId, message: event.message });
            }
            break;
        }
      }
    } catch (error) {
      failure = error instanceof Error ? error.message : String(error);
    }
    return { type: MessageType.Error, exchangeId, message: failure };
  }

  private requestApproval(exchangeId: string, action: ApprovalAction): Promise<boolean> {
    const isOver = this.closing.signal.aborted || this.activeExchangeId !== exchangeId;
    if (isOver || this.declined) {
      return Promise.resolve(false);
    }
    const requestId = randomUUID();
    return new Promise((answer) => {
      this.waitingApprovals.set(requestId, { exchangeId, answer });
      this.send({ type: MessageType.ApprovalRequest, exchangeId, requestId, action });
    });
  }

  private declineWaitingApprovals(): void {
    for (const requestId of [...this.waitingApprovals.keys()]) {
      this.settleApproval(requestId, false);
    }
  }

  private settleApproval(requestId: string, approved: boolean): void {
    const waiting = this.waitingApprovals.get(requestId);
    if (!waiting) {
      return;
    }
    this.waitingApprovals.delete(requestId);
    const { exchangeId, answer } = waiting;
    this.send({ type: MessageType.ApprovalResolved, exchangeId, requestId, approved });
    answer(approved);
  }

  private send(message: ServerMessage): void {
    if (!this.closing.signal.aborted) {
      this.page.send(message);
    }
  }
}
