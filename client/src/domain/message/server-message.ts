import type { ReplyChunkMessage } from "./reply-chunk-message.ts";
import type { ReplyCompleteMessage } from "./reply-complete-message.ts";
import type { ReplyStoppedMessage } from "./reply-stopped-message.ts";
import type { ToolDeniedMessage } from "./tool-denied-message.ts";
import type { ApprovalRequestMessage } from "./approval-request-message.ts";
import type { ApprovalResolvedMessage } from "./approval-resolved-message.ts";
import type { CommandStartedMessage } from "./command-started-message.ts";
import type { CommandOutputMessage } from "./command-output-message.ts";
import type { CommandEndedMessage } from "./command-ended-message.ts";
import type { InputStartedMessage } from "./input-started-message.ts";
import type { InputTakenBackMessage } from "./input-taken-back-message.ts";
import type { QuestionRequestMessage } from "./question-request-message.ts";
import type { QuestionResolvedMessage } from "./question-resolved-message.ts";
import type { SuggestionMessage } from "./suggestion-message.ts";
import type { CommandInBackgroundMessage } from "./command-in-background-message.ts";
import type { SettingsMessage } from "./settings-message.ts";
import type { FileChangedMessage } from "./file-changed-message.ts";
import type { SessionListMessage } from "./session-list-message.ts";
import type { SessionOpenedMessage } from "./session-opened-message.ts";
import type { SessionUnreadableMessage } from "./session-unreadable-message.ts";
import type { StageServerMessage } from "./stage-server-message.ts";
import type { ErrorMessage } from "./error-message.ts";

export type ServerMessage =
  | ReplyChunkMessage
  | ReplyCompleteMessage
  | ReplyStoppedMessage
  | ToolDeniedMessage
  | ApprovalRequestMessage
  | ApprovalResolvedMessage
  | CommandStartedMessage
  | CommandOutputMessage
  | CommandEndedMessage
  | InputStartedMessage
  | InputTakenBackMessage
  | QuestionRequestMessage
  | QuestionResolvedMessage
  | SuggestionMessage
  | CommandInBackgroundMessage
  | SettingsMessage
  | FileChangedMessage
  | SessionListMessage
  | SessionOpenedMessage
  | SessionUnreadableMessage
  | StageServerMessage
  | ErrorMessage;
