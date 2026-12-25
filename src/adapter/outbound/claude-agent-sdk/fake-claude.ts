import { resolve } from "node:path";
import type { ModelInfo, Options, SDKMessage, SDKUserMessage } from "@anthropic-ai/claude-agent-sdk";
import type { AgentEvent } from "../../../usecase/port/outbound/agent-event/agent-event.ts";
import type { AskUser } from "../../../usecase/port/outbound/agent-port/ask-user.ts";
import type { RequestApproval } from "../../../usecase/port/outbound/agent-port/request-approval.ts";
import type { ClaudeQuery, RunQuery } from "./claude-query.ts";
import { ClaudeSession } from "./claude-session.ts";
import { OutputStore } from "./shared-command/output-store.ts";

export const PROJECT_FOLDER = resolve("/demo");

export class FakeClaude {
  readonly options: Options[] = [];
  readonly prompts: SDKUserMessage[] = [];
  readonly events: AgentEvent[] = [];
  readonly calls: string[] = [];
  readonly session: ClaudeSession;
  readonly applied = { model: "claude-opus", effort: "high" as string | null };
  stillQueued: string[] = [];
  failingChange: string | undefined;
  modeInEffect: string | undefined;
  autoSetting: string | undefined;
  refusedCancels = 0;
  readonly models: ModelInfo[] = [
    { value: "default", resolvedModel: "claude-opus", displayName: "Default", description: "" },
    {
      value: "opus",
      resolvedModel: "claude-opus",
      displayName: "Opus",
      description: "Strong",
      supportedEffortLevels: ["low", "medium", "high"],
      supportsAutoMode: true,
    },
    { value: "small", displayName: "Small", description: "Fast" },
  ];
  private readonly messages: (SDKMessage | Error | undefined)[] = [];
  private wake: () => void = () => {};

  constructor(
    requestApproval: RequestApproval = async () => true,
    askUser: AskUser = async () => undefined,
    sessionId?: string,
  ) {
    const listener = { onEvent: (event: AgentEvent) => void this.events.push(event), requestApproval, askUser };
    const runQuery: RunQuery = ({ prompt, options }) => this.run(prompt, options);
    this.session = new ClaudeSession(runQuery, listener, new OutputStore("outputs"), PROJECT_FOLDER, sessionId);
  }

  async emit(...messages: Record<string, unknown>[]): Promise<void> {
    this.messages.push(
      ...messages.map((message) => ({ session_id: "s1", parent_tool_use_id: null, ...message }) as unknown as SDKMessage),
    );
    await this.settle();
  }

  async end(error?: Error): Promise<void> {
    this.messages.push(error);
    await this.settle();
  }

  async settle(): Promise<void> {
    this.wake();
    await new Promise((resolve) => setImmediate(resolve));
  }

  private run(prompts: AsyncIterable<SDKUserMessage>, options: Options): ClaudeQuery {
    this.options.push(options);
    void this.collect(prompts);
    const interrupt = async () => (this.calls.push("interrupt"), { still_queued: this.stillQueued });
    const cancelAsyncMessage = async (id: string) => (this.calls.push(`cancel ${id}`), this.refusedCancels-- <= 0);
    const change = async (name: string, value: unknown) => {
      if (this.failingChange === name) {
        throw new Error(`${name} failed`);
      }
      this.calls.push(`${name} ${String(value)}`);
    };
    return {
      [Symbol.asyncIterator]: () => this.stream(),
      interrupt: interrupt as ClaudeQuery["interrupt"],
      cancelAsyncMessage,
      setPermissionMode: async (mode) => (await change("mode", mode), { mode: this.modeInEffect ?? mode }),
      setModel: (model) => change("model", model),
      applyFlagSettings: ({ effortLevel }) => change("effort", effortLevel),
      supportedModels: async () => this.models,
      getSettings: async () => ({
        applied: this.applied,
        effective: { permissions: { ...(this.autoSetting && { disableAutoMode: this.autoSetting }) } },
      }),
    };
  }

  private async collect(prompts: AsyncIterable<SDKUserMessage>): Promise<void> {
    for await (const prompt of prompts) {
      this.prompts.push(prompt);
    }
  }

  private async *stream(): AsyncGenerator<SDKMessage> {
    for (;;) {
      while (this.messages.length === 0) {
        await new Promise<void>((resolve) => (this.wake = resolve));
      }
      const message = this.messages.shift();
      if (message instanceof Error) {
        throw message;
      }
      if (message === undefined) {
        return;
      }
      yield message;
    }
  }
}
