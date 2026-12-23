import type { ApprovalAction } from "../../domain/approval/approval-action.ts";
import { MessageType } from "../../domain/message/message-type.ts";
import type { ServerMessage } from "../../domain/message/server-message.ts";
import type { ConversationPort } from "../port/inbound/conversation-port/conversation-port.ts";
import { AgentEventKind } from "../port/outbound/agent-event/agent-event-kind.ts";
import type { AgentEvent } from "../port/outbound/agent-event/agent-event.ts";
import type { AgentPort } from "../port/outbound/agent-port/agent-port.ts";
import type { AgentSession } from "../port/outbound/agent-port/agent-session.ts";
import type { PagePort } from "../port/outbound/page-port/page-port.ts";
import type { ActiveReply } from "./active-reply.ts";
import { ReplyEnding } from "./reply-ending.ts";
import { WaitingApprovals } from "./waiting-approvals.ts";

export class ConversationService implements ConversationPort {
  private readonly approvals = new WaitingApprovals((message) => this.send(message));
  private readonly session: AgentSession;
  private readonly queuedPrompts: string[] = [];
  private active: ActiveReply | undefined;
  private isClosed = false;

  constructor(
    agent: AgentPort,
    private readonly page: PagePort,
  ) {
    this.session = agent.open({
      onEvent: (event) => this.handleEvent(event),
      requestApproval: (action) => this.requestApproval(action),
    });
  }

  handlePrompt(exchangeId: string, text: string): void {
    if (this.active === undefined) {
      this.begin(exchangeId);
    } else {
      this.queuedPrompts.push(exchangeId);
    }
    this.session.send(exchangeId, text);
  }

  async takeBack(exchangeId: string): Promise<void> {
    if (!this.queuedPrompts.includes(exchangeId) || !(await this.session.takeBack(exchangeId))) {
      return;
    }
    if (this.leaveQueue(exchangeId)) {
      this.send({ type: MessageType.InputTakenBack, exchangeId });
    }
  }

  stop(exchangeId: string): void {
    if (this.active?.exchangeId !== exchangeId || this.active.ending !== undefined) {
      return;
    }
    this.active.ending = ReplyEnding.Stopped;
    this.approvals.declineAll();
    void this.session.stop(exchangeId);
  }

  answerApproval(requestId: string, approved: boolean): void {
    if (!this.approvals.has(requestId)) {
      const message = "there is no request waiting for this answer";
      this.send({ type: MessageType.Error, exchangeId: "", message });
      return;
    }
    if (approved) {
      this.approvals.settle(requestId, true);
      return;
    }
    if (this.active !== undefined) {
      this.active.ending ??= ReplyEnding.Declined;
    }
    this.approvals.declineAll();
  }

  close(): void {
    this.isClosed = true;
    this.approvals.declineAll();
    this.session.close();
  }

  private handleEvent(event: AgentEvent): void {
    if (this.active === undefined) {
      return;
    }
    const { exchangeId, ending } = this.active;
    switch (event.kind) {
      case AgentEventKind.PromptStarted:
        if (this.leaveQueue(event.promptId)) {
          this.send({ type: MessageType.ReplyComplete, exchangeId });
          this.begin(event.promptId);
        }
        break;
      case AgentEventKind.Chunk:
        if (ending === undefined) {
          this.send({ type: MessageType.ReplyChunk, exchangeId, text: event.text });
        }
        break;
      case AgentEventKind.ToolDenied:
        if (ending === undefined) {
          this.send({ type: MessageType.ToolDenied, exchangeId, message: event.message });
        }
        break;
      case AgentEventKind.CommandStarted:
        this.send({ type: MessageType.CommandStarted, exchangeId, commandId: event.commandId, command: event.command });
        break;
      case AgentEventKind.CommandOutput:
        this.send({ type: MessageType.CommandOutput, exchangeId, commandId: event.commandId, text: event.text });
        break;
      case AgentEventKind.CommandEnded:
        this.send({ type: MessageType.CommandEnded, exchangeId, commandId: event.commandId, outcome: event.outcome });
        break;
      case AgentEventKind.TurnEnded:
        this.endReply(this.active, event.failure);
        break;
    }
  }

  private begin(exchangeId: string): void {
    this.active = { exchangeId };
    this.send({ type: MessageType.InputStarted, exchangeId });
  }

  private endReply({ exchangeId, ending }: ActiveReply, failure: string | undefined): void {
    this.active = undefined;
    this.approvals.declineAll();
    if (ending === ReplyEnding.Stopped) {
      this.send({ type: MessageType.ReplyStopped, exchangeId });
    } else if (ending === undefined && failure !== undefined) {
      this.send({ type: MessageType.Error, exchangeId, message: failure });
    } else {
      this.send({ type: MessageType.ReplyComplete, exchangeId });
    }
    const next = this.queuedPrompts.shift();
    if (next !== undefined) {
      this.begin(next);
    }
  }

  private leaveQueue(exchangeId: string): boolean {
    const place = this.queuedPrompts.indexOf(exchangeId);
    if (place < 0) {
      return false;
    }
    this.queuedPrompts.splice(place, 1);
    return true;
  }

  private requestApproval(action: ApprovalAction): Promise<boolean> {
    if (this.isClosed || this.active === undefined || this.active.ending !== undefined) {
      return Promise.resolve(false);
    }
    return this.approvals.ask(this.active.exchangeId, action);
  }

  private send(message: ServerMessage): void {
    if (!this.isClosed) {
      this.page.send(message);
    }
  }
}
