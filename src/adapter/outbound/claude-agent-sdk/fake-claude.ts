import type { Options, SDKMessage, SDKUserMessage } from "@anthropic-ai/claude-agent-sdk";
import type { AgentEvent } from "../../../usecase/port/outbound/agent-event/agent-event.ts";
import type { AskUser } from "../../../usecase/port/outbound/agent-port/ask-user.ts";
import type { RequestApproval } from "../../../usecase/port/outbound/agent-port/request-approval.ts";
import type { ClaudeQuery } from "./claude-query.ts";
import { ClaudeSession } from "./claude-session.ts";
import { OutputStore } from "./shared-command/output-store.ts";

export class FakeClaude {
  readonly options: Options[] = [];
  readonly prompts: SDKUserMessage[] = [];
  readonly events: AgentEvent[] = [];
  readonly calls: string[] = [];
  readonly session: ClaudeSession;
  stillQueued: string[] = [];
  refusedCancels = 0;
  private readonly messages: (SDKMessage | Error | undefined)[] = [];
  private wake: () => void = () => {};

  constructor(requestApproval: RequestApproval = async () => true, askUser: AskUser = async () => undefined) {
    const listener = { onEvent: (event: AgentEvent) => void this.events.push(event), requestApproval, askUser };
    this.session = new ClaudeSession(({ prompt, options }) => this.run(prompt, options), listener, new OutputStore("outputs"));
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
    return { [Symbol.asyncIterator]: () => this.stream(), interrupt, cancelAsyncMessage } as ClaudeQuery;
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
