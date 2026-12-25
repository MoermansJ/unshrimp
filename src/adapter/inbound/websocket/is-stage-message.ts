import type { ClientMessage } from "../../../domain/message/client-message.ts";
import { MessageType } from "../../../domain/message/message-type.ts";
import type { StageClientMessage } from "../../../domain/message/stage-client-message.ts";

const STAGE_MESSAGES: ReadonlySet<MessageType> = new Set([
  MessageType.ShowStages,
  MessageType.HideStages,
  MessageType.OpenStep,
  MessageType.OpenStageDiff,
]);

export function isStageMessage(message: ClientMessage): message is StageClientMessage {
  return STAGE_MESSAGES.has(message.type);
}
