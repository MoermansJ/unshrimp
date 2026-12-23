import type { SessionSettings } from "../settings/session-settings.ts";
import type { MessageType } from "./message-type.ts";

export interface SettingsMessage {
  type: MessageType.Settings;
  settings: SessionSettings;
  problem?: string;
}
