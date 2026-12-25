import type { ModelInfo } from "@anthropic-ai/claude-agent-sdk";
import type { AgentSettings } from "../../../domain/settings/agent-settings.ts";
import { ApprovalMode } from "../../../domain/settings/approval-mode.ts";
import { EffortLevel } from "../../../domain/settings/effort-level.ts";
import type { ModelChoice } from "../../../domain/settings/model-choice.ts";
import type { ClaudeQuery } from "./claude-query.ts";
import { SdkPermissionMode } from "./sdk-message/sdk-permission-mode.ts";

const ACCOUNT_DEFAULT = "default";
const SDK_MODE_BY_MODE: Record<ApprovalMode, SdkPermissionMode> = {
  [ApprovalMode.AskFirst]: SdkPermissionMode.Default,
  [ApprovalMode.AcceptEdits]: SdkPermissionMode.AcceptEdits,
  [ApprovalMode.Plan]: SdkPermissionMode.Plan,
  [ApprovalMode.Auto]: SdkPermissionMode.Auto,
};

export class ClaudeChoices {
  mode = ApprovalMode.AskFirst;
  private model: string | undefined;
  private effort: EffortLevel | undefined;

  get isEmpty(): boolean {
    return this.mode === ApprovalMode.AskFirst && this.model === undefined && this.effort === undefined;
  }

  async setMode(query: ClaudeQuery, mode: ApprovalMode): Promise<void> {
    await query.setPermissionMode(SDK_MODE_BY_MODE[mode]);
    this.mode = mode;
  }

  async setModel(query: ClaudeQuery, model: string | undefined): Promise<void> {
    await query.setModel(model);
    this.model = model;
  }

  async setEffort(query: ClaudeQuery, effort: EffortLevel | undefined): Promise<void> {
    await query.applyFlagSettings({ effortLevel: effort ?? null });
    this.effort = effort;
  }

  async applyAgain(query: ClaudeQuery): Promise<void> {
    await query.setPermissionMode(SDK_MODE_BY_MODE[this.mode]);
    if (this.model !== undefined) {
      await query.setModel(this.model);
    }
    if (this.effort !== undefined) {
      await query.applyFlagSettings({ effortLevel: this.effort });
    }
  }

  async read(query: ClaudeQuery): Promise<AgentSettings> {
    const [infos, settings] = await Promise.all([query.supportedModels(), query.getSettings?.()]);
    if (!settings?.applied) {
      throw new Error("Claude did not report its settings");
    }
    const { model, effort } = settings.applied;
    const inUse = infos.filter((info) => (info.resolvedModel ?? info.value) === model);
    const current = inUse.find(({ value }) => value === this.model) ?? inUse.find(isRealModel) ?? inUse[0];
    const effortInUse = toEffortLevels([effort])[0];
    return {
      models: infos.filter(isRealModel).map(toModelChoice),
      model: current ? toModelChoice(current) : { id: model, name: model, description: "", effortLevels: [] },
      ...(effortInUse && { effort: effortInUse }),
    };
  }
}

function isRealModel({ value }: ModelInfo): boolean {
  return value !== ACCOUNT_DEFAULT;
}

function toModelChoice({ value, displayName, description, supportedEffortLevels = [] }: ModelInfo): ModelChoice {
  return { id: value, name: displayName, description, effortLevels: toEffortLevels(supportedEffortLevels) };
}

function toEffortLevels(levels: (string | null)[]): EffortLevel[] {
  return Object.values(EffortLevel).filter((level) => levels.includes(level));
}
