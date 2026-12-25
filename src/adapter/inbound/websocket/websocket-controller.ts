import type { WebSocket } from "ws";
import { parseClientMessage } from "./parse.ts";
import { encodeServerMessage } from "./encode.ts";
import { ProtocolError } from "../../../domain/error/protocol-error.ts";
import { MessageType } from "../../../domain/message/message-type.ts";
import type { ConversationPort } from "../../../usecase/port/inbound/conversation-port/conversation-port.ts";
import type { SessionPort } from "../../../usecase/port/inbound/session-port/session-port.ts";
import type { ConversationMessage } from "./conversation-message.ts";
import { isStageMessage } from "./is-stage-message.ts";
import type { PagePort } from "../../../usecase/port/outbound/page-port/page-port.ts";

export function handleConnection(socket: WebSocket, openSessions: (page: PagePort) => SessionPort): void {
  const page: PagePort = { send: (message) => socket.send(encodeServerMessage(message)) };
  const sessions = openSessions(page);
  socket.on("message", (data) => handleRawMessage(page, sessions, data.toString()));
  socket.on("close", () => sessions.close());
  void sessions.showList();
}

function handleRawMessage(page: PagePort, sessions: SessionPort, raw: string): void {
  let clientMessage;
  try {
    clientMessage = parseClientMessage(raw);
  } catch (error) {
    const message = error instanceof ProtocolError ? error.message : "unexpected error";
    page.send({ type: MessageType.Error, exchangeId: "", message });
    return;
  }

  if (clientMessage.type === MessageType.OpenSession) {
    void sessions.open(clientMessage.sessionId);
  } else if (clientMessage.type === MessageType.LeaveSession) {
    void sessions.leave();
  } else if (isStageMessage(clientMessage)) {
    page.send({ type: MessageType.Error, exchangeId: "", message: "stages are not available yet" });
  } else if (sessions.conversation === undefined) {
    page.send({ type: MessageType.Error, exchangeId: "", message: "no session is open" });
  } else {
    passOn(clientMessage, sessions.conversation);
  }
}

function passOn(clientMessage: ConversationMessage, conversation: ConversationPort): void {
  switch (clientMessage.type) {
    case MessageType.Prompt:
      conversation.handlePrompt(clientMessage.exchangeId, clientMessage.text);
      break;
    case MessageType.RunCommand:
      conversation.runCommand(clientMessage.exchangeId, clientMessage.command);
      break;
    case MessageType.MoveToBackground:
      conversation.moveToBackground(clientMessage.exchangeId);
      break;
    case MessageType.ApprovalAnswer:
      conversation.answerApproval(clientMessage.requestId, clientMessage.approved);
      break;
    case MessageType.QuestionAnswer:
      conversation.answerQuestion(clientMessage.requestId, clientMessage.answers);
      break;
    case MessageType.ChooseMode:
      void conversation.chooseMode(clientMessage.mode);
      break;
    case MessageType.ChooseModel:
      void conversation.chooseModel(clientMessage.model);
      break;
    case MessageType.ChooseEffort:
      void conversation.chooseEffort(clientMessage.effort);
      break;
    case MessageType.Stop:
      conversation.stop(clientMessage.exchangeId);
      break;
    case MessageType.TakeBack:
      void conversation.takeBack(clientMessage.exchangeId);
      break;
  }
}
