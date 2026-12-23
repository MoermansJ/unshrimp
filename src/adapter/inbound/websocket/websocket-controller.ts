import type { WebSocket } from "ws";
import { parseClientMessage } from "./parse.ts";
import { encodeServerMessage } from "./encode.ts";
import { ProtocolError } from "../../../domain/error/protocol-error.ts";
import { MessageType } from "../../../domain/message/message-type.ts";
import type { ConversationPort } from "../../../usecase/port/inbound/conversation-port/conversation-port.ts";
import type { PagePort } from "../../../usecase/port/outbound/page-port/page-port.ts";

export function handleConnection(
  socket: WebSocket,
  openConversation: (page: PagePort) => ConversationPort
): void {
  const page: PagePort = { send: (message) => socket.send(encodeServerMessage(message)) };
  const conversation = openConversation(page);
  socket.on("message", (data) => handleRawMessage(page, conversation, data.toString()));
  socket.on("close", () => conversation.close());
}

function handleRawMessage(page: PagePort, conversation: ConversationPort, raw: string): void {
  let clientMessage;
  try {
    clientMessage = parseClientMessage(raw);
  } catch (error) {
    const message = error instanceof ProtocolError ? error.message : "unexpected error";
    page.send({ type: MessageType.Error, exchangeId: "", message });
    return;
  }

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
