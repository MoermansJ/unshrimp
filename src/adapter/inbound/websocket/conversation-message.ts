import type { ClientMessage } from "../../../domain/message/client-message.ts";
import type { LeaveSessionMessage } from "../../../domain/message/leave-session-message.ts";
import type { OpenSessionMessage } from "../../../domain/message/open-session-message.ts";
import type { StageClientMessage } from "../../../domain/message/stage-client-message.ts";

export type ConversationMessage = Exclude<ClientMessage, OpenSessionMessage | LeaveSessionMessage | StageClientMessage>;
