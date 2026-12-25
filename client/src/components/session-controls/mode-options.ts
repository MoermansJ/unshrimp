import { ApprovalMode } from "../../domain/settings/approval-mode.ts";

export const MODE_OPTIONS = [
  {
    mode: ApprovalMode.AskFirst,
    label: "Ask first",
    description: "Every command and file change waits for your approval.",
  },
  {
    mode: ApprovalMode.AcceptEdits,
    label: "Accept edits",
    description: "Claude changes files in the project without asking. Commands still wait for your approval.",
  },
  {
    mode: ApprovalMode.Plan,
    label: "Plan",
    description: "Claude looks around and proposes, but changes no files.",
  },
  {
    mode: ApprovalMode.Auto,
    label: "Auto",
    description: "Claude works without asking. A safety check blocks risky actions, but it can make mistakes.",
  },
];
