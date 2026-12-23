import type { CanUseTool, HookCallback, HookCallbackMatcher } from "@anthropic-ai/claude-agent-sdk";
import type { ApprovalAction } from "../../../domain/approval/approval-action.ts";
import type { RequestApproval } from "../../../usecase/port/outbound/agent-port/request-approval.ts";
import { changesNothing } from "./changes-nothing.ts";
import { describeAction } from "./describe-action.ts";
import { SdkPermissionBehavior } from "./sdk-message/sdk-permission-behavior.ts";

const DECLINED_MESSAGE = "The user declined this action. Stop and wait for the next prompt.";
const ONE_WEEK_IN_SECONDS = 604_800;

export class ApprovalGate {
  private readonly declinedToolUses = new Set<string>();
  private readonly approvedInputs = new Map<string, string>();

  constructor(
    private readonly requestApproval: RequestApproval,
    private readonly interruptClaude: () => void,
    private readonly onActionStart: (toolUseId: string, action: ApprovalAction) => void,
  ) {}

  wasDeclined(toolUseId: string): boolean {
    return this.declinedToolUses.has(toolUseId);
  }

  readonly canUseTool: CanUseTool = async (tool, input, { toolUseID }) => {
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
    if (await this.ask(hookInput.tool_name, input, hookInput.tool_use_id)) {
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

  private async ask(tool: string, input: Record<string, unknown>, toolUseId: string): Promise<boolean> {
    const approved = await this.requestApproval(describeAction(tool, input));
    if (approved) {
      this.approvedInputs.set(toolUseId, JSON.stringify(input));
    } else {
      this.declinedToolUses.add(toolUseId);
    }
    return approved;
  }
}
