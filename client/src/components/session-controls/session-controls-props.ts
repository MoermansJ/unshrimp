import type { ApprovalMode } from "../../domain/settings/approval-mode.ts";
import type { EffortLevel } from "../../domain/settings/effort-level.ts";
import type { SessionSettings } from "../../domain/settings/session-settings.ts";
import type { OpenPicker } from "./open-picker.ts";

export interface SessionControlsProps {
  settings: SessionSettings;
  openPicker: OpenPicker | undefined;
  onOpen: (picker: OpenPicker | undefined) => void;
  onMode: (mode: ApprovalMode) => void;
  onModel: (model: string | undefined) => void;
  onEffort: (effort: EffortLevel | undefined) => void;
}
