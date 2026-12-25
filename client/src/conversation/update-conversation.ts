import { MessageType } from "../domain/message/message-type.ts";
import type { ServerMessage } from "../domain/message/server-message.ts";
import { applyServerMessage } from "./apply-server-message.ts";
import type { Conversation } from "./conversation.ts";
import type { Exchange } from "./exchange.ts";
import { joinDrafts } from "./join-drafts.ts";
import { restoreExchange } from "./restore-exchange.ts";

export function updateConversation(conversation: Conversation, message: ServerMessage, now: number): Conversation {
  switch (message.type) {
    case MessageType.InputTakenBack:
      return returnToInput(conversation, conversation.exchanges.find(({ id }) => id === message.exchangeId));
    case MessageType.SessionList: {
      const { projectFolder, sessions } = message;
      return { projectFolder, sessions, startProblem: conversation.startProblem, exchanges: [], draft: "" };
    }
    case MessageType.SessionUnreadable:
      return { ...conversation, startProblem: message.message };
    case MessageType.SessionOpened: {
      const { title, history } = message;
      return {
        projectFolder: conversation.projectFolder,
        session: { title },
        exchanges: history.map(restoreExchange).reverse(),
        draft: "",
      };
    }
    case MessageType.Settings:
      return { ...conversation, settings: message.settings, problem: message.problem };
    case MessageType.Suggestion:
      return { ...conversation, suggestion: { exchangeId: message.exchangeId, text: message.text } };
    case MessageType.StageList:
    case MessageType.StepContent:
    case MessageType.StageDiff:
      return conversation;
    default:
      return { ...conversation, exchanges: applyServerMessage(conversation.exchanges, message, now) };
  }
}

function returnToInput(conversation: Conversation, takenBack: Exchange | undefined): Conversation {
  const { draft, setAsideDraft } = conversation;
  const exchanges = conversation.exchanges.filter((exchange) => exchange !== takenBack);
  return setAsideDraft === undefined
    ? { ...conversation, exchanges, draft: joinDrafts(draft, takenBack?.prompt) }
    : { ...conversation, exchanges, setAsideDraft: joinDrafts(setAsideDraft, takenBack?.prompt) };
}
