import { ApprovalMode } from "../../domain/settings/approval-mode.ts";
import type { AgentSettings } from "../../domain/settings/agent-settings.ts";
import type { EffortLevel } from "../../domain/settings/effort-level.ts";
import type { RememberedChoice } from "../../domain/settings/remembered-choice.ts";
import type { SessionSettings } from "../../domain/settings/session-settings.ts";
import type { AgentSession } from "../port/outbound/agent-port/agent-session.ts";
import type { ChoiceStorePort } from "../port/outbound/choice-store-port/choice-store-port.ts";

const BACK_TO_ASK_FIRST = "The approval mode is Ask first again.";

export class SettingsControl {
  private mode = ApprovalMode.AskFirst;
  private agent: AgentSettings | undefined;

  constructor(
    private readonly session: AgentSession,
    private readonly store: ChoiceStorePort,
    private readonly show: (settings: SessionSettings, problem?: string) => void,
  ) {}

  async applyRemembered(): Promise<void> {
    const { model, effort } = this.store.load();
    let problem: string | undefined;
    if (model !== undefined && !(await succeeds(this.session.setModel(model)))) {
      problem = `The model "${model}" is no longer available. This session uses the model from your Claude settings.`;
    }
    if (effort !== undefined && !(await succeeds(this.session.setEffort(effort)))) {
      problem ??= "The remembered effort could not be set.";
    }
    await this.report(problem);
  }

  async chooseMode(mode: ApprovalMode): Promise<void> {
    if (mode === ApprovalMode.Auto && this.agent?.autoUnavailable !== undefined) {
      await this.report(this.agent.autoUnavailable);
    } else if (await succeeds(this.session.setMode(mode))) {
      this.mode = mode;
      await this.report();
    } else {
      await this.report("The approval mode could not be changed.");
    }
  }

  async autoEnded(): Promise<void> {
    if (this.mode === ApprovalMode.Auto) {
      this.mode = ApprovalMode.AskFirst;
      await this.report(`Auto is no longer available. ${BACK_TO_ASK_FIRST}`);
    }
  }

  async chooseModel(model: string | undefined): Promise<void> {
    if (await succeeds(this.session.setModel(model))) {
      await this.report(this.remember({ ...this.store.load(), model }));
    } else {
      await this.report("The model could not be changed.");
    }
  }

  async chooseEffort(effort: EffortLevel | undefined): Promise<void> {
    if (await succeeds(this.session.setEffort(effort))) {
      await this.report(this.remember({ ...this.store.load(), effort }));
    } else {
      await this.report("The effort could not be changed.");
    }
  }

  private remember(choice: RememberedChoice): string | undefined {
    try {
      this.store.save(choice);
      return undefined;
    } catch {
      return "This choice is in use now, but it could not be remembered for the next session.";
    }
  }

  private async report(problem?: string): Promise<void> {
    this.agent = await this.session.readSettings().catch(() => this.agent);
    const autoProblem = await this.leaveUnavailableAuto();
    this.show({ mode: this.mode, ...(this.agent && { agent: this.agent }), remembered: this.store.load() }, autoProblem ?? problem);
  }

  private async leaveUnavailableAuto(): Promise<string | undefined> {
    const reason = this.agent?.autoUnavailable;
    if (this.mode !== ApprovalMode.Auto || reason === undefined) {
      return undefined;
    }
    if (!(await succeeds(this.session.setMode(ApprovalMode.AskFirst)))) {
      return `${reason} The approval mode could not be changed.`;
    }
    this.mode = ApprovalMode.AskFirst;
    return `${reason} ${BACK_TO_ASK_FIRST}`;
  }
}

function succeeds(change: Promise<void>): Promise<boolean> {
  return change.then(
    () => true,
    () => false,
  );
}
