import type { ModelInfo, Options, Query, SDKMessage, SDKUserMessage } from "@anthropic-ai/claude-agent-sdk";
import type { EffortLevel } from "../../../domain/settings/effort-level.ts";

export interface ClaudeQuery extends AsyncIterable<SDKMessage> {
  interrupt: Query["interrupt"];
  setPermissionMode(mode: string): Promise<{ mode?: string } | undefined>;
  setModel: Query["setModel"];
  applyFlagSettings(settings: { effortLevel: EffortLevel | null }): Promise<unknown>;
  supportedModels(): Promise<ModelInfo[]>;
  getSettings?(): Promise<{
    applied?: { model: string; effort: string | null };
    effective?: { permissions?: { disableAutoMode?: string } };
  }>;
  cancelAsyncMessage?(promptId: string): Promise<boolean>;
}

export type RunQuery = (params: { prompt: AsyncIterable<SDKUserMessage>; options: Options }) => ClaudeQuery;
