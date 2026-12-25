import { ApprovalMode } from "../../domain/settings/approval-mode.ts";
import type { MenuOption } from "../menu/menu-option.ts";
import { MODE_OPTIONS } from "./mode-options.ts";

export function describeModes(autoUnavailable: string | undefined): MenuOption[] {
  return MODE_OPTIONS.map((option) =>
    option.mode === ApprovalMode.Auto && autoUnavailable !== undefined
      ? { ...option, description: autoUnavailable, isDisabled: true }
      : option,
  );
}
