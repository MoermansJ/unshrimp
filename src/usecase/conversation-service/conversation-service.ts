import type { ApprovalAction } from "../../domain/approval/approval-action.ts";
import { MessageType } from "../../domain/message/message-type.ts";
import type { ServerMessage } from "../../domain/message/server-message.ts";
import type { Question } from "../../domain/question/question.ts";
import type { ApprovalMode } from "../../domain/settings/approval-mode.ts";
import type { EffortLevel } from "../../domain/settings/effort-level.ts";
import type { ConversationPort } from "../port/inbound/conversation-port/conversation-port.ts";
import { AgentEventKind } from "../port/outbound/agent-event/agent-event-kind.ts";
import type { AgentEvent } from "../port/outbound/agent-event/agent-event.ts";
import type { AgentPort } from "../port/outbound/agent-port/agent-port.ts";
import type { AgentSession } from "../port/outbound/agent-port/agent-session.ts";
import type { ChoiceStorePort } from "../port/outbound/choice-store-port/choice-store-port.ts";
import type { PagePort } from "../port/outbound/page-port/page-port.ts";
import type { ShellPort } from "../port/outbound/shell-port/shell-port.ts";
import type { ShellSession } from "../port/outbound/shell-port/shell-session.ts";
import type { ActiveReply } from "./active-reply.ts";
import { InputKind } from "./input-kind.ts";
import type { PendingInput } from "./pending-input.ts";
import { ReplyEnding } from "./reply-ending.ts";
import { SettingsControl } from "./settings-control.ts";
import { TypedCommands } from "./typed-commands.ts";
import { WaitingRequests } from "./waiting-requests.ts";

export class ConversationService implements ConversationPort {
  private readonly approvals = new WaitingRequests<boolean>(false, (exchangeId, requestId, approved) =>
    this.send({ type: MessageType.ApprovalResolved, exchangeId, requestId, approved }),
  );
  private readonly questions = new WaitingRequests<string[] | undefined>(undefined, (exchangeId, requestId, answers) =>
    this.send({ type: MessageType.QuestionResolved, exchangeId, requestId, ...(answers && { answers }) }),
  );
  private readonly session: AgentSession;
  private readonly shell: ShellSession;
  private readonly commands: TypedCommands;
  private readonly settings: SettingsControl;
  private readonly pending: PendingInput[] = [];
  private readonly queuedPrompts: string[] = [];
  private active: ActiveReply | undefined;
  private canSuggestFor: string | undefined;
  private isReady = false;
  private isClosed = false;

  constructor(
    agent: AgentPort,
    shell: ShellPort,
    choices: ChoiceStorePort,
    private readonly page: PagePort,
    sessionId?: string,
  ) {
    this.session = agent.open(
      {
        onEvent: (event) => this.handleEvent(event),
        requestApproval: (action) => this.requestApproval(action),
        askUser: (questions) => this.askUser(questions),
      },
      sessionId,
    );
    this.shell = shell.open();
    this.commands = new TypedCommands(
      this.shell,
      (message) => this.send(message),
      (command) => this.session.share(command),
      () => this.startPending(),
    );
    this.settings = new SettingsControl(this.session, choices, (settings, problem) =>
      this.send({ type: MessageType.Settings, settings, ...(problem && { problem }) }),
    );
    void this.settings.applyRemembered().then(() => {
      this.isReady = true;
      this.startPending();
    });
  }

  handlePrompt(exchangeId: string, text: string): void {
    this.pending.push({ kind: InputKind.Prompt, exchangeId, text });
    this.startPending();
  }

  runCommand(exchangeId: string, command: string): void {
    this.pending.push({ kind: InputKind.Command, exchangeId, text: command });
    this.startPending();
  }

  moveToBackground(exchangeId: string): void {
    this.commands.moveToBackground(exchangeId);
  }

  async takeBack(exchangeId: string): Promise<void> {
    const place = this.pending.findIndex((input) => input.exchangeId === exchangeId);
    if (place >= 0) {
      this.pending.splice(place, 1);
      this.send({ type: MessageType.InputTakenBack, exchangeId });
      return;
    }
    if (!this.queuedPrompts.includes(exchangeId) || !(await this.session.takeBack(exchangeId))) {
      return;
    }
    if (this.leaveQueue(exchangeId)) {
      this.send({ type: MessageType.InputTakenBack, exchangeId });
    }
  }

  stop(exchangeId: string): void {
    if (this.commands.stop(exchangeId)) {
      return;
    }
    if (this.active?.exchangeId !== exchangeId || this.active.ending !== undefined) {
      return;
    }
    this.active.ending = ReplyEnding.Stopped;
    this.refuseRequests();
    void this.session.stop(exchangeId);
  }

  answerApproval(requestId: string, approved: boolean): void {
    if (!this.approvals.has(requestId)) {
      this.rejectAnswer();
    } else if (approved) {
      this.approvals.settle(requestId, true);
    } else {
      this.endByRefusal();
    }
  }

  answerQuestion(requestId: string, answers: string[] | undefined): void {
    if (!this.questions.has(requestId)) {
      this.rejectAnswer();
    } else if (answers === undefined) {
      this.endByRefusal();
    } else {
      this.questions.settle(requestId, answers);
    }
  }

  chooseMode(mode: ApprovalMode): Promise<void> {
    return this.settings.chooseMode(mode);
  }

  chooseModel(model: string | undefined): Promise<void> {
    return this.settings.chooseModel(model);
  }

  chooseEffort(effort: EffortLevel | undefined): Promise<void> {
    return this.settings.chooseEffort(effort);
  }

  close(): void {
    this.isClosed = true;
    this.pending.length = 0;
    this.refuseRequests();
    this.shell.close();
    this.session.close();
  }

  private handleEvent(event: AgentEvent): void {
    if (event.kind === AgentEventKind.Suggestion) {
      this.suggest(event.text);
      return;
    }
    if (event.kind === AgentEventKind.AutoEnded) {
      void this.settings.autoEnded();
      return;
    }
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
      case AgentEventKind.FileChanged:
        this.send({ type: MessageType.FileChanged, exchangeId, action: event.action });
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

  private startPending(): void {
    const [next] = this.pending;
    if (next === undefined || !this.canStart(next)) {
      return;
    }
    this.pending.shift();
    if (next.kind === InputKind.Command) {
      this.send({ type: MessageType.InputStarted, exchangeId: next.exchangeId });
      this.commands.start(next.exchangeId, next.text);
    } else {
      this.passToClaude(next);
    }
    this.startPending();
  }

  private canStart({ kind }: PendingInput): boolean {
    return !this.commands.isBusy && (kind === InputKind.Prompt ? this.isReady : this.active === undefined);
  }

  private passToClaude({ exchangeId, text }: PendingInput): void {
    this.commands.shareNewOutput();
    if (this.active === undefined) {
      this.begin(exchangeId);
    } else {
      this.queuedPrompts.push(exchangeId);
    }
    this.session.send(exchangeId, text);
  }

  private begin(exchangeId: string): void {
    this.active = { exchangeId };
    this.canSuggestFor = undefined;
    this.send({ type: MessageType.InputStarted, exchangeId });
  }

  private endReply({ exchangeId, ending }: ActiveReply, failure: string | undefined): void {
    this.active = undefined;
    this.refuseRequests();
    if (ending === ReplyEnding.Stopped) {
      this.send({ type: MessageType.ReplyStopped, exchangeId });
    } else if (ending === undefined && failure !== undefined) {
      this.send({ type: MessageType.Error, exchangeId, message: failure });
    } else {
      this.canSuggestFor = ending === undefined && this.pending.length === 0 ? exchangeId : undefined;
      this.send({ type: MessageType.ReplyComplete, exchangeId });
    }
    const next = this.queuedPrompts.shift();
    if (next === undefined) {
      this.startPending();
    } else {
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

  private suggest(text: string): void {
    if (this.canSuggestFor !== undefined) {
      this.send({ type: MessageType.Suggestion, exchangeId: this.canSuggestFor, text });
    }
  }

  private requestApproval(action: ApprovalAction): Promise<boolean> {
    const exchangeId = this.exchangeThatCanAsk();
    if (exchangeId === undefined) {
      return Promise.resolve(false);
    }
    return this.approvals.ask(exchangeId, (requestId) =>
      this.send({ type: MessageType.ApprovalRequest, exchangeId, requestId, action }),
    );
  }

  private askUser(questions: Question[]): Promise<string[] | undefined> {
    const exchangeId = this.exchangeThatCanAsk();
    if (exchangeId === undefined) {
      return Promise.resolve(undefined);
    }
    return this.questions.ask(exchangeId, (requestId) =>
      this.send({ type: MessageType.QuestionRequest, exchangeId, requestId, questions }),
    );
  }

  private exchangeThatCanAsk(): string | undefined {
    return this.isClosed || this.active?.ending !== undefined ? undefined : this.active?.exchangeId;
  }

  private endByRefusal(): void {
    if (this.active !== undefined) {
      this.active.ending ??= ReplyEnding.Declined;
    }
    this.refuseRequests();
  }

  private refuseRequests(): void {
    this.approvals.refuseAll();
    this.questions.refuseAll();
  }

  private rejectAnswer(): void {
    const message = "there is no request waiting for this answer";
    this.send({ type: MessageType.Error, exchangeId: "", message });
  }

  private send(message: ServerMessage): void {
    if (!this.isClosed) {
      this.page.send(message);
    }
  }
}
