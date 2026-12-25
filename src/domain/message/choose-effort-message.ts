import type { EffortLevel } from "../settings/effort-level.ts";
import type { MessageType } from "./message-type.ts";

export interface ChooseEffortMessage {
  type: MessageType.ChooseEffort;
  effort?: EffortLevel;
}
