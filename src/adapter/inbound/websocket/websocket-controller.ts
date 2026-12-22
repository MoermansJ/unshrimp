import type { WebSocket } from "ws";
import { parseClientMessage } from "./parse.ts";
import { encodeServerMessage } from "./encode.ts";
import { ProtocolError } from "../../../domain/error/protocol-error.ts";
import { MessageType } from "../../../domain/message/message-type.ts";
import type { ConversationPort } from "../../../usecase/port/inbound/conversation-port/conversation-port.ts";

export function handleConnection(socket: WebSocket, conversation: ConversationPort): void {
  socket.on("message", (data) => handleRawMessage(socket, conversation, data.toString()));
}

async function handleRawMessage(
  socket: WebSocket,
  conversation: ConversationPort,
  raw: string
): Promise<void> {
  let clientMessage;
  try {
    clientMessage = parseClientMessage(raw);
  } catch (error) {
    const message = error instanceof ProtocolError ? error.message : "unexpected error";
    socket.send(encodeServerMessage({ type: MessageType.Error, exchangeId: "", message }));
    return;
  }

  if (clientMessage.type === MessageType.ApprovalAnswer) {
    const message = "there is no request waiting for this answer";
    socket.send(encodeServerMessage({ type: MessageType.Error, exchangeId: "", message }));
    return;
  }

  for await (const serverMessage of conversation.handlePrompt(
    clientMessage.exchangeId,
    clientMessage.text
  )) {
    socket.send(encodeServerMessage(serverMessage));
  }
}
