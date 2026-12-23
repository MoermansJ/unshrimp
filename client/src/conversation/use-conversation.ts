import { useCallback, useEffect, useRef, useState } from "react";
import type { ClientMessage } from "../domain/message/client-message.ts";
import { MessageType } from "../domain/message/message-type.ts";
import type { ServerMessage } from "../domain/message/server-message.ts";
import type { Conversation } from "./conversation.ts";
import { ExchangeStatus } from "./exchange-status.ts";
import type { Exchange } from "./exchange.ts";
import { failExchange } from "./fail-exchange.ts";
import { isUnfinished } from "./is-unfinished.ts";
import { updateConversation } from "./update-conversation.ts";
import type { UseConversationResult } from "./use-conversation-result.ts";

const CONNECTION_LOST = "The connection to the server was lost. Reload the page to continue.";

export function useConversation(): UseConversationResult {
  const [conversation, setConversation] = useState<Conversation>({ exchanges: [], draft: "" });
  const socketRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    const socket = new WebSocket(`ws://${location.host}/ws`);
    socketRef.current = socket;

    socket.addEventListener("message", (event) => {
      const message = JSON.parse(event.data as string) as ServerMessage;
      setConversation((previous) => updateConversation(previous, message, Date.now()));
    });
    socket.addEventListener("close", () => {
      setConversation((previous) => ({ ...previous, exchanges: previous.exchanges.map(failIfUnfinished) }));
    });

    return () => {
      socket.close();
    };
  }, []);

  const send = useCallback((message: ClientMessage): boolean => {
    const socket = socketRef.current;
    if (socket?.readyState !== WebSocket.OPEN) {
      return false;
    }
    socket.send(JSON.stringify(message));
    return true;
  }, []);

  const setDraft = useCallback((draft: string) => setConversation((previous) => ({ ...previous, draft })), []);

  const sendPrompt = useCallback(
    (text: string) => {
      const id = crypto.randomUUID();
      const isSent = send({ type: MessageType.Prompt, exchangeId: id, text });
      setConversation(({ exchanges, setAsideDraft }) => {
        const status = exchanges.some(isUnfinished) ? ExchangeStatus.Queued : ExchangeStatus.Working;
        const exchange: Exchange = { id, prompt: text, parts: [], status, startedAt: Date.now() };
        return { exchanges: [isSent ? exchange : failIfUnfinished(exchange), ...exchanges], draft: "", setAsideDraft };
      });
    },
    [send],
  );

  const takeBack = useCallback((exchangeId: string) => void send({ type: MessageType.TakeBack, exchangeId }), [send]);

  const stop = useCallback((exchangeId: string) => void send({ type: MessageType.Stop, exchangeId }), [send]);

  const answerApproval = useCallback(
    (requestId: string, approved: boolean) => void send({ type: MessageType.ApprovalAnswer, requestId, approved }),
    [send],
  );

  const answerQuestion = useCallback(
    (requestId: string, answers: string[] | undefined) =>
      void send({ type: MessageType.QuestionAnswer, requestId, ...(answers && { answers }) }),
    [send],
  );

  const startReply = useCallback(
    () => setConversation((previous) => ({ ...previous, draft: "", setAsideDraft: previous.draft })),
    [],
  );

  const endReply = useCallback(
    () =>
      setConversation(({ setAsideDraft, ...previous }) => ({ ...previous, draft: setAsideDraft ?? previous.draft })),
    [],
  );

  return {
    ...conversation,
    setDraft,
    sendPrompt,
    takeBack,
    stop,
    answerApproval,
    answerQuestion,
    startReply,
    endReply,
  };
}

function failIfUnfinished(exchange: Exchange): Exchange {
  return isUnfinished(exchange) ? failExchange(exchange, CONNECTION_LOST, Date.now()) : exchange;
}
