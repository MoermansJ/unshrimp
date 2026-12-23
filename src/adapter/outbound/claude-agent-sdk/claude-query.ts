import type { Options, Query, SDKMessage, SDKUserMessage } from "@anthropic-ai/claude-agent-sdk";

export interface ClaudeQuery extends AsyncIterable<SDKMessage>, Pick<Query, "interrupt"> {
  cancelAsyncMessage?(promptId: string): Promise<boolean>;
}

export type RunQuery = (params: { prompt: AsyncIterable<SDKUserMessage>; options: Options }) => ClaudeQuery;
