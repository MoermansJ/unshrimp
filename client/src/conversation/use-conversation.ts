import { useEffect, useRef, useState } from "react";
import { MessageType } from "../domain/message/message-type.ts";
import type { ServerMessage } from "../domain/message/server-message.ts";
import { applyServerMessage } from "./apply-server-message.ts";
import { ExchangeStatus } from "./exchange-status.ts";
import type { Exchange } from "./exchange.ts";
import { failExchange } from "./fail-exchange.ts";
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
      parts: [],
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

  function answerApproval(requestId: string, approved: boolean): void {
    const socket = socketRef.current;
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: MessageType.ApprovalAnswer, requestId, approved }));
    }
  }

  return { exchanges, sendPrompt, answerApproval };
}

function failIfWorking(exchange: Exchange): Exchange {
  return exchange.status === ExchangeStatus.Working ? failExchange(exchange, CONNECTION_LOST, Date.now()) : exchange;
}
