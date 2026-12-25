import { ApprovalActionKind } from "../../../../domain/approval/approval-action-kind.ts";
import type { ApprovalAction } from "../../../../domain/approval/approval-action.ts";
import type { CommandOutcome } from "../../../../domain/command/command-outcome.ts";
import { CommandOutcomeKind } from "../../../../domain/command/command-outcome-kind.ts";
import { MessageType } from "../../../../domain/message/message-type.ts";
import type { ServerMessage } from "../../../../domain/message/server-message.ts";
import type { PastExchange } from "../../../../domain/session/past-exchange.ts";
import { readCommandResult } from "../command/command-result.ts";
import { describeAction } from "../describe-action.ts";
import { changesFile } from "../file-changes.ts";
import { readQuestions } from "../read-questions.ts";
import { DECLINED_MESSAGE } from "../refusals.ts";
import { describeBlock, isBlockedBySafetyCheck } from "../safety-check.ts";
import { SdkContentBlockType } from "../sdk-message/sdk-content-block-type.ts";
import { SdkToolName } from "../sdk-message/sdk-tool-name.ts";
import { readAnswers } from "./read-answers.ts";
import type { StoredBlock } from "./stored-block.ts";
import { textsOf } from "./stored-input.ts";

const CREATED = "File created";
const STOPPED: CommandOutcome = { kind: CommandOutcomeKind.Stopped };

export class PastExchangeBuilder {
  finishedAt: number;
  private readonly messages: ServerMessage[] = [];
  private readonly openActions = new Map<string, StoredBlock>();
  private isStopped = false;

  constructor(
    private readonly id: string,
    private readonly input: string,
    private readonly startedAt: number,
    private readonly isTypedCommand: boolean,
  ) {
    this.finishedAt = startedAt;
  }

  addReply(blocks: StoredBlock[]): void {
    for (const block of blocks) {
      if (block.type === SdkContentBlockType.Text && block.text) {
        this.messages.push({ type: MessageType.ReplyChunk, exchangeId: this.id, text: `\n\n${block.text}` });
      } else if (block.type === SdkContentBlockType.ToolUse && block.id !== undefined) {
        this.openActions.set(block.id, block);
      }
    }
  }

  isWaitingFor({ tool_use_id: id = "" }: StoredBlock): boolean {
    return this.openActions.has(id);
  }

  addResult({ tool_use_id: id = "", content, is_error: isError = false }: StoredBlock): void {
    const action = this.openActions.get(id);
    if (action !== undefined) {
      this.openActions.delete(id);
      this.addAction(id, action, resultText(content), isError);
    }
  }

  addCommand(command: string, output: string, outcome: CommandOutcome, commandId = this.id): void {
    const { id: exchangeId } = this;
    this.messages.push({ type: MessageType.CommandStarted, exchangeId, commandId, command });
    if (output !== "") {
      this.messages.push({ type: MessageType.CommandOutput, exchangeId, commandId, text: output });
    }
    this.messages.push({ type: MessageType.CommandEnded, exchangeId, commandId, outcome });
  }

  stop(): void {
    this.isStopped = true;
  }

  build(): PastExchange {
    for (const [id, action] of this.openActions) {
      this.addAction(id, action, "", true);
    }
    this.openActions.clear();
    if (!this.isTypedCommand) {
      const type = this.isStopped ? MessageType.ReplyStopped : MessageType.ReplyComplete;
      this.messages.push({ type, exchangeId: this.id });
    }
    const { id, input, startedAt, finishedAt, messages } = this;
    return { id, input, startedAt, finishedAt, messages };
  }

  private addAction(id: string, { name = "", input = {} }: StoredBlock, result: string, isError: boolean): void {
    const { id: exchangeId } = this;
    if (name === SdkToolName.AskUserQuestion) {
      const questions = readQuestions(input);
      const answers = isError ? {} : { answers: readAnswers(questions, result) };
      this.messages.push({ type: MessageType.QuestionRequest, exchangeId, requestId: id, questions });
      this.messages.push({ type: MessageType.QuestionResolved, exchangeId, requestId: id, ...answers });
      return;
    }
    const action = asItWas(describeAction(name, input), result);
    if (isError && result.includes(DECLINED_MESSAGE)) {
      this.messages.push({ type: MessageType.ApprovalRequest, exchangeId, requestId: id, action });
      this.messages.push({ type: MessageType.ApprovalResolved, exchangeId, requestId: id, approved: false });
    } else if (isError && isBlockedBySafetyCheck(result)) {
      this.messages.push({ type: MessageType.ToolDenied, exchangeId, message: describeBlock(action, result) });
    } else if (action.kind === ApprovalActionKind.Command) {
      const { text, outcome } = isError
        ? readCommandResult(undefined, result, true)
        : { text: result, outcome: { kind: CommandOutcomeKind.Ended } as const };
      this.addCommand(action.command, text, result === "" && isError ? STOPPED : outcome, id);
    } else if (changesFile(name) && !isError) {
      this.messages.push({ type: MessageType.FileChanged, exchangeId, action });
    }
  }
}

function asItWas(action: ApprovalAction, result: string): ApprovalAction {
  return action.kind === ApprovalActionKind.FileWrite
    ? { ...action, replacesExisting: !result.startsWith(CREATED) }
    : action;
}

function resultText(content: unknown): string {
  return typeof content === "string" || Array.isArray(content) ? textsOf(content).join("\n") : "";
}
