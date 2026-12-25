import { DiffLineKind } from "../../../../domain/stage/diff/diff-line-kind.ts";
import { FileChangeResult } from "../../../../domain/stage/step/file-change-result.ts";
import { HookOutcomeKind } from "../../../../domain/stage/step/hook-outcome-kind.ts";
import { StepKind } from "../../../../domain/stage/step/step-kind.ts";
import type { SessionEvent } from "../../../../usecase/port/outbound/session-log-port/session-event.ts";
import { SessionEventKind } from "../../../../usecase/port/outbound/session-log-port/session-event-kind.ts";
import type { StepRan } from "../../../../usecase/port/outbound/session-log-port/step-ran.ts";
import { countLines } from "../../diff/to-hunk.ts";
import { readCommandResult } from "../command/command-result.ts";
import type { StoredBlock } from "../history/stored-block.ts";
import { isInterruption, readPrompt, textsOf } from "../history/stored-input.ts";
import { DECLINED_MESSAGE } from "../refusals.ts";
import { SdkContentBlockType } from "../sdk-message/sdk-content-block-type.ts";
import { SdkMessageType } from "../sdk-message/sdk-message-type.ts";
import { describeStep } from "./describe-step.ts";
import { readHunks } from "./file-change.ts";
import type { HookAttachment } from "./hook-attachment.ts";
import { hookName } from "./hook-name.ts";
import type { QueuedMessage } from "./queued-message.ts";
import { readReportedScan } from "./reported-scan.ts";
import type { SessionEntry } from "./session-entry.ts";
import { onlyRecords, readMarkers } from "./stage-calls.ts";

const HUMAN = "human";
const LOCAL_ROWS: ReadonlySet<string | undefined> = new Set(["local", "harness"]);
const REMINDER = /<system-reminder>[\s\S]*?<\/system-reminder>/g;
const REJECTED = "doesn't want to proceed";

export class SessionEventReader {
  private readonly read: SessionEvent[] = [];
  private readonly calls = new Map<string, { event: StepRan; input: Record<string, unknown> }>();
  private readonly unfinished = new Set<SessionEvent>();

  constructor(
    private readonly sessionId: string,
    private readonly shorten: (path: string) => string,
  ) {}

  get events(): SessionEvent[] {
    return this.read.filter((event) => !this.unfinished.has(event));
  }

  add(entry: SessionEntry): void {
    const time = Date.parse(entry.timestamp ?? "");
    if (entry.isSidechain || Number.isNaN(time) || entry.uuid === undefined) {
      return;
    }
    const content = entry.message?.content;
    if (entry.attachment !== undefined) {
      this.addAttachment(entry.attachment, entry.uuid, time);
    } else if (entry.type === SdkMessageType.Assistant && Array.isArray(content)) {
      content.forEach((block) => this.addCall(block, time));
    } else if (entry.type === SdkMessageType.User && content !== undefined) {
      const results = Array.isArray(content) ? content.filter(({ type }) => type === SdkContentBlockType.ToolResult) : [];
      results.forEach((result) => this.addResult(result, entry.toolUseResult));
      if (results.length === 0) {
        this.addInput(entry, textsOf(content).join("\n"), entry.uuid, time);
      }
    }
  }

  private addInput({ isMeta, isCompactSummary, rowSource, origin }: SessionEntry, text: string, id: string, time: number): void {
    if (isInterruption(text)) {
      this.read.push({ kind: SessionEventKind.Interrupted, id, time });
    } else if (!isMeta && !isCompactSummary && (origin === undefined ? !LOCAL_ROWS.has(rowSource) : origin.kind === HUMAN)) {
      this.addMessage(text, id, time);
    }
  }

  private addMessage(written: string, id: string, time: number): void {
    const text = readPrompt(written.replace(REMINDER, "").trim());
    if (text !== undefined) {
      this.read.push({ kind: SessionEventKind.MessageWritten, id, time, text });
    }
  }

  private addCall({ type, id, name = "", input = {} }: StoredBlock, time: number): void {
    if (type !== SdkContentBlockType.ToolUse || id === undefined || this.calls.has(id)) {
      return;
    }
    const step = describeStep(id, name, input, this.shorten);
    const event: StepRan = { kind: SessionEventKind.StepRan, id, time, step };
    this.calls.set(id, { event, input });
    this.read.push(event);
    if (step.kind === StepKind.FileChange || (step.kind === StepKind.Command && onlyRecords(step.command))) {
      this.unfinished.add(event);
    }
  }

  private addResult({ tool_use_id: id = "", content, is_error: isError = false }: StoredBlock, output: unknown): void {
    const call = this.calls.get(id);
    if (call === undefined) {
      return;
    }
    const { event, input } = call;
    const { step, time } = event;
    if (step.kind === StepKind.FileChange) {
      this.unfinished.delete(event);
      event.step = isError
        ? { ...step, result: isDeclined(content) ? FileChangeResult.Declined : FileChangeResult.Failed }
        : { ...step, ...countChanges(input, output) };
    } else if (step.kind === StepKind.Command) {
      const { text, outcome } = readCommandResult(output, content, isError);
      event.step = runsInBackground(output) ? step : { ...step, outcome };
      if (isError && onlyRecords(step.command)) {
        this.unfinished.delete(event);
      }
      readMarkers(text).forEach((marker, index) =>
        this.read.push({ kind: SessionEventKind.TurnNamed, id: `${id}-${index}`, time, ...marker }),
      );
    }
  }

  private addAttachment(attachment: HookAttachment | QueuedMessage, id: string, time: number): void {
    if (attachment.type === "queued_command") {
      const { prompt, source_uuid: sourceId, commandMode, isMeta, origin } = attachment;
      if (origin?.kind === HUMAN && commandMode === "prompt" && !isMeta && prompt !== undefined) {
        this.addMessage(textsOf(prompt).join("\n"), sourceId ?? id, time);
      }
      return;
    }
    if (!["hook_success", "hook_non_blocking_error", "hook_blocking_error"].includes(attachment.type)) {
      return;
    }
    const call = this.calls.get(attachment.toolUseID ?? "");
    const log = attachment.blockingError?.blockingError ?? "";
    const file = call?.event.step.kind === StepKind.FileChange ? call.event.step.path : undefined;
    const scan = call && file !== undefined ? readReportedScan(log, call.event.id, this.sessionId, time, file) : undefined;
    if (call !== undefined && scan !== undefined) {
      call.event.reportedScan = scan;
      return;
    }
    const kind = attachment.type === "hook_success" ? HookOutcomeKind.Ran : HookOutcomeKind.Failed;
    const { exitCode } = attachment;
    this.read.push({
      kind: SessionEventKind.StepRan,
      id,
      time,
      step: {
        kind: StepKind.Hook,
        id,
        name: hookName(attachment),
        outcome: { kind },
        ...(typeof exitCode === "number" && { exitCode }),
      },
    });
  }
}

function countChanges(input: Record<string, unknown>, output: unknown): { added: number; removed: number } {
  const hunks = readHunks(input, output);
  return { added: countLines(hunks, DiffLineKind.Added), removed: countLines(hunks, DiffLineKind.Removed) };
}

function runsInBackground(output: unknown): boolean {
  return typeof output === "object" && output !== null && "backgroundTaskId" in output;
}

function isDeclined(content: unknown): boolean {
  const text = typeof content === "string" ? content : JSON.stringify(content ?? "");
  return text.includes(DECLINED_MESSAGE) || text.includes(REJECTED);
}
