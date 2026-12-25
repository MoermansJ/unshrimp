import type { CanUseTool, HookCallback, HookCallbackMatcher, PermissionResult } from "@anthropic-ai/claude-agent-sdk";
import type { ApprovalAction } from "../../../domain/approval/approval-action.ts";
import { ApprovalMode } from "../../../domain/settings/approval-mode.ts";
import type { AskUser } from "../../../usecase/port/outbound/agent-port/ask-user.ts";
import type { RequestApproval } from "../../../usecase/port/outbound/agent-port/request-approval.ts";
import { changesNothing } from "./changes-nothing.ts";
import type { ClaudeChoices } from "./claude-choices.ts";
import { describeAction } from "./describe-action.ts";
import { changesFile, changesOrdinaryProjectFile } from "./file-changes.ts";
import { readQuestions } from "./read-questions.ts";
import { DECLINED_MESSAGE, DISMISSED_MESSAGE, PLAN_MESSAGE } from "./refusals.ts";
import { SdkPermissionBehavior } from "./sdk-message/sdk-permission-behavior.ts";
import { SdkToolName } from "./sdk-message/sdk-tool-name.ts";

const ONE_WEEK_IN_SECONDS = 604_800;

export class ApprovalGate {
  private readonly declinedToolUses = new Set<string>();
  private readonly unaskedChanges = new Map<string, ApprovalAction>();
  private readonly checkedActions = new Map<string, ApprovalAction>();
  private readonly approvedInputs = new Map<string, string>();

  constructor(
    private readonly projectFolder: string,
    private readonly choices: ClaudeChoices,
    private readonly requestApproval: RequestApproval,
    private readonly askUser: AskUser,
    private readonly interruptClaude: () => void,
    private readonly onActionStart: (toolUseId: string, action: ApprovalAction) => void,
    private readonly onActionCheck: (toolUseId: string, action: ApprovalAction) => void,
  ) {}

  takeUnaskedChange(toolUseId: string): ApprovalAction | undefined {
    const action = this.unaskedChanges.get(toolUseId);
    this.unaskedChanges.delete(toolUseId);
    return action;
  }

  takeCheckedAction(toolUseId: string): ApprovalAction | undefined {
    const action = this.checkedActions.get(toolUseId);
    this.checkedActions.delete(toolUseId);
    return action;
  }

  wasDeclined(toolUseId: string): boolean {
    return this.declinedToolUses.has(toolUseId);
  }

  readonly canUseTool: CanUseTool = async (tool, input, { toolUseID }) => {
    if (tool === SdkToolName.AskUserQuestion) {
      return this.askQuestions(input, toolUseID);
    }
    if (this.approvedInputs.get(toolUseID) === JSON.stringify(input) || (await this.ask(tool, input, toolUseID))) {
      this.onActionStart(toolUseID, describeAction(tool, input));
      return { behavior: SdkPermissionBehavior.Allow, updatedInput: input };
    }
    return { behavior: SdkPermissionBehavior.Deny, message: DECLINED_MESSAGE, interrupt: true };
  };

  private readonly holdUntilApproved: HookCallback = async (hookInput) => {
    if (hookInput.hook_event_name !== "PreToolUse" || changesNothing(hookInput.tool_name)) {
      return {};
    }
    const input = hookInput.tool_input as Record<string, unknown>;
    const tool = hookInput.tool_name;
    if (this.choices.mode === ApprovalMode.Plan && changesFile(tool)) {
      this.declinedToolUses.add(hookInput.tool_use_id);
      return {
        hookSpecificOutput: {
          hookEventName: hookInput.hook_event_name,
          permissionDecision: SdkPermissionBehavior.Deny,
          permissionDecisionReason: PLAN_MESSAGE,
        },
      };
    }
    if (this.choices.mode === ApprovalMode.Auto && tool !== SdkToolName.AskUserQuestion) {
      this.leaveToSafetyCheck(tool, input, hookInput.tool_use_id);
      return {};
    }
    if (this.choices.mode === ApprovalMode.AcceptEdits && changesOrdinaryProjectFile(tool, input, this.projectFolder)) {
      this.unaskedChanges.set(hookInput.tool_use_id, describeAction(tool, input));
      return {};
    }
    if (tool === SdkToolName.AskUserQuestion || (await this.ask(tool, input, hookInput.tool_use_id))) {
      return {
        hookSpecificOutput: {
          hookEventName: hookInput.hook_event_name,
          permissionDecision: SdkPermissionBehavior.Ask,
        },
      };
    }
    if (hookInput.agent_id) {
      this.interruptClaude();
    }
    return {
      continue: false,
      stopReason: DECLINED_MESSAGE,
      hookSpecificOutput: {
        hookEventName: hookInput.hook_event_name,
        permissionDecision: SdkPermissionBehavior.Deny,
        permissionDecisionReason: DECLINED_MESSAGE,
      },
    };
  };

  readonly beforeToolUse: HookCallbackMatcher = { hooks: [this.holdUntilApproved], timeout: ONE_WEEK_IN_SECONDS };

  private leaveToSafetyCheck(tool: string, input: Record<string, unknown>, toolUseId: string): void {
    const action = describeAction(tool, input);
    this.checkedActions.set(toolUseId, action);
    if (changesFile(tool)) {
      this.unaskedChanges.set(toolUseId, action);
    }
    this.onActionCheck(toolUseId, action);
  }

  private async askQuestions(input: Record<string, unknown>, toolUseId: string): Promise<PermissionResult> {
    const questions = readQuestions(input);
    const answers = await this.askUser(questions);
    if (answers === undefined) {
      this.declinedToolUses.add(toolUseId);
      return { behavior: SdkPermissionBehavior.Deny, message: DISMISSED_MESSAGE, interrupt: true };
    }
    const answerByQuestion = Object.fromEntries(questions.map(({ text }, index) => [text, answers[index] ?? ""]));
    return { behavior: SdkPermissionBehavior.Allow, updatedInput: { ...input, answers: answerByQuestion } };
  }

  private async ask(tool: string, input: Record<string, unknown>, toolUseId: string): Promise<boolean> {
    this.unaskedChanges.delete(toolUseId);
    const approved = await this.requestApproval(describeAction(tool, input));
    if (approved) {
      this.approvedInputs.set(toolUseId, JSON.stringify(input));
    } else {
      this.declinedToolUses.add(toolUseId);
    }
    return approved;
  }
}
