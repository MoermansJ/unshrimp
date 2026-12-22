import { useEffect, useRef, useState } from "react";
import { MessageType } from "../domain/message/message-type.ts";
import type { ServerMessage } from "../domain/message/server-message.ts";
import { applyServerMessage } from "./apply-server-message.ts";
import { ExchangeStatus } from "./exchange-status.ts";
import type { Exchange } from "./exchange.ts";
import type { UseConversationResult } from "./use-conversation-result.ts";

const CONNECTION_LOST = "The connection to the server was lost. Reload the page to continue.";

export function useConversation(): UseConversationResult {
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const socketRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    const socket = new WebSocket(`ws://${location.host}/ws`);
    socketRef.current = socket;

    socket.addEventListener("message", (event) => {
      const message = JSON.parse(event.data as string) as ServerMessage;
      setExchanges((previous) => applyServerMessage(previous, message, Date.now()));
    });
    socket.addEventListener("close", () => {
      setExchanges((previous) => previous.map(failIfWorking));
    });

    return () => {
      socket.close();
    };
  }, []);

  function sendPrompt(text: string): void {
    const exchange: Exchange = {
      id: crypto.randomUUID(),
      prompt: text,
      reply: "",
      status: ExchangeStatus.Working,
      startedAt: Date.now(),
    };
    const socket = socketRef.current;
    const connected = socket?.readyState === WebSocket.OPEN;
    setExchanges((previous) => [connected ? exchange : failIfWorking(exchange), ...previous]);
    if (connected) {
      socket.send(JSON.stringify({ type: MessageType.Prompt, exchangeId: exchange.id, text }));
    }
  }

  return { exchanges, sendPrompt };
}

function failIfWorking(exchange: Exchange): Exchange {
  if (exchange.status !== ExchangeStatus.Working) {
    return exchange;
  }
  const reply = exchange.reply === "" ? CONNECTION_LOST : `${exchange.reply}\n\n${CONNECTION_LOST}`;
  return { ...exchange, reply, status: ExchangeStatus.Failed, finishedAt: Date.now() };
}
