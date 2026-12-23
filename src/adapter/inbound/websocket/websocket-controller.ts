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

async function handleRawMessage(
  page: PagePort,
  conversation: ConversationPort,
  raw: string
): Promise<void> {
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
      await conversation.handlePrompt(clientMessage.exchangeId, clientMessage.text);
      break;
    case MessageType.ApprovalAnswer:
      conversation.answerApproval(clientMessage.requestId, clientMessage.approved);
      break;
    case MessageType.Stop:
    case MessageType.TakeBack:
      page.send({ type: MessageType.Error, exchangeId: "", message: "this is not possible yet" });
      break;
  }
}
