import type { SDKUserMessage } from "@anthropic-ai/claude-agent-sdk";

export class PromptInbox implements AsyncIterable<SDKUserMessage> {
  private readonly prompts: SDKUserMessage[] = [];
  private wake: () => void = () => {};
  private isClosed = false;

  constructor(private isHeld = false) {}

  open(): void {
    this.isHeld = false;
    this.wake();
  }

  push(promptId: string, text: string): void {
    this.add(promptId, text);
  }

  note(noteId: string, text: string): void {
    this.add(noteId, text, { shouldQuery: false });
  }

  close(): void {
    this.isClosed = true;
    this.wake();
  }

  private add(id: string, text: string, options: Partial<SDKUserMessage> = {}): void {
    this.prompts.push({
      type: "user",
      message: { role: "user", content: text },
      parent_tool_use_id: null,
      uuid: id as SDKUserMessage["uuid"],
      priority: "next",
      ...options,
    });
    this.wake();
  }

  async *[Symbol.asyncIterator](): AsyncIterator<SDKUserMessage> {
    while (!this.isClosed) {
      const prompt = this.isHeld ? undefined : this.prompts.shift();
      if (prompt === undefined) {
        await new Promise<void>((resolve) => (this.wake = resolve));
      } else {
        yield prompt;
      }
    }
  }
}
