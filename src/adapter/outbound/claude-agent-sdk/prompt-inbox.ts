import type { SDKUserMessage } from "@anthropic-ai/claude-agent-sdk";

export class PromptInbox implements AsyncIterable<SDKUserMessage> {
  private readonly prompts: SDKUserMessage[] = [];
  private wake: () => void = () => {};
  private isClosed = false;

  push(promptId: string, text: string): void {
    this.prompts.push({
      type: "user",
      message: { role: "user", content: text },
      parent_tool_use_id: null,
      uuid: promptId as SDKUserMessage["uuid"],
      priority: "next",
    });
    this.wake();
  }

  close(): void {
    this.isClosed = true;
    this.wake();
  }

  async *[Symbol.asyncIterator](): AsyncIterator<SDKUserMessage> {
    while (!this.isClosed) {
      const prompt = this.prompts.shift();
      if (prompt === undefined) {
        await new Promise<void>((resolve) => (this.wake = resolve));
      } else {
        yield prompt;
      }
    }
  }
}
