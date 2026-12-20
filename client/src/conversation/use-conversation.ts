import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { MessageType } from "../domain/message/message-type.ts";
import type { ServerMessage } from "../domain/message/server-message.ts";
import type { Exchange } from "./exchange.ts";

interface UseConversationResult {
  exchanges: Exchange[];
  sendPrompt: (text: string) => void;
}

export function useConversation(): UseConversationResult {
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const socketRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    const socket = new WebSocket(`ws://${location.host}/ws`);
    socketRef.current = socket;

    socket.addEventListener("message", (event) => {
      const message = JSON.parse(event.data as string) as ServerMessage;
      applyServerMessage(message, setExchanges);
    });

    return () => {
      socket.close();
    };
  }, []);

  function sendPrompt(text: string): void {
    const exchangeId = crypto.randomUUID();
    setExchanges((previous) => [{ id: exchangeId, prompt: text, reply: "", denied: false }, ...previous]);
    socketRef.current?.send(JSON.stringify({ type: MessageType.Prompt, exchangeId, text }));
  }

  return { exchanges, sendPrompt };
}

function applyServerMessage(message: ServerMessage, setExchanges: Dispatch<SetStateAction<Exchange[]>>): void {
  setExchanges((previous) =>
    previous.map((exchange) => {
      if (exchange.id !== message.exchangeId) {
        return exchange;
      }
      switch (message.type) {
        case MessageType.ReplyChunk:
          return { ...exchange, reply: exchange.reply + message.text };
        case MessageType.ReplyComplete:
          return exchange;
        case MessageType.ToolDenied:
        case MessageType.Error:
          return { ...exchange, reply: message.message, denied: true };
      }
    }),
  );
}
