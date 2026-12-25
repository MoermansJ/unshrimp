import type { ModelInfo } from "@anthropic-ai/claude-agent-sdk";
import type { AgentSettings } from "../../../domain/settings/agent-settings.ts";
import { ApprovalMode } from "../../../domain/settings/approval-mode.ts";
import { EffortLevel } from "../../../domain/settings/effort-level.ts";
import type { ModelChoice } from "../../../domain/settings/model-choice.ts";
import type { ClaudeQuery } from "./claude-query.ts";
import { SdkPermissionMode } from "./sdk-message/sdk-permission-mode.ts";

const ACCOUNT_DEFAULT = "default";
const DISABLED = "disable";
const AUTO_IS_OFF = "Auto is turned off in the Claude settings.";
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
  private changes = 0;

  get isEmpty(): boolean {
    return this.mode === ApprovalMode.AskFirst && this.model === undefined && this.effort === undefined;
  }

  async setMode(query: ClaudeQuery, mode: ApprovalMode): Promise<void> {
    const previous = this.mode;
    if (previous === ApprovalMode.Auto) {
      this.mode = ApprovalMode.AskFirst;
    }
    try {
      await this.change(() => requestMode(query, mode));
      this.mode = mode;
    } catch (error) {
      this.mode = previous;
      throw error;
    }
  }

  async setModel(query: ClaudeQuery, model: string | undefined): Promise<void> {
    await this.change(() => query.setModel(model));
    this.model = model;
  }

  async setEffort(query: ClaudeQuery, effort: EffortLevel | undefined): Promise<void> {
    await query.applyFlagSettings({ effortLevel: effort ?? null });
    this.effort = effort;
  }

  async applyAgain(query: ClaudeQuery): Promise<void> {
    const { model, effort, mode } = this;
    if (model !== undefined) {
      await query.setModel(model);
    }
    if (effort !== undefined) {
      await query.applyFlagSettings({ effortLevel: effort });
    }
    await requestMode(query, mode);
  }

  leaveAutoUnless(sdkMode: string | undefined): boolean {
    if (this.mode !== ApprovalMode.Auto || sdkMode === undefined || sdkMode === SdkPermissionMode.Auto) {
      return false;
    }
    this.mode = ApprovalMode.AskFirst;
    return this.changes === 0;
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
    const isAutoOff = settings.effective?.permissions?.disableAutoMode === DISABLED;
    const autoUnavailable = isAutoOff ? AUTO_IS_OFF : current && !current.supportsAutoMode ? withoutAuto(current) : undefined;
    return {
      models: infos.filter(isRealModel).map(toModelChoice),
      model: current ? toModelChoice(current) : { id: model, name: model, description: "", effortLevels: [] },
      ...(effortInUse && { effort: effortInUse }),
      ...(autoUnavailable && { autoUnavailable }),
    };
  }

  private async change(request: () => Promise<void>): Promise<void> {
    this.changes += 1;
    try {
      await request();
    } finally {
      this.changes -= 1;
    }
  }
}

async function requestMode(query: ClaudeQuery, mode: ApprovalMode): Promise<void> {
  const wanted = SDK_MODE_BY_MODE[mode];
  const answer = await query.setPermissionMode(wanted);
  if (answer?.mode !== undefined && answer.mode !== wanted) {
    throw new Error(`Claude is in mode ${answer.mode} instead of ${wanted}`);
  }
}

function withoutAuto({ displayName }: ModelInfo): string {
  return `${displayName} does not support Auto.`;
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
