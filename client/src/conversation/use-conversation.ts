import { useCallback, useEffect, useRef, useState } from "react";
import type { ClientMessage } from "../domain/message/client-message.ts";
import { MessageType } from "../domain/message/message-type.ts";
import type { ApprovalMode } from "../domain/settings/approval-mode.ts";
import type { EffortLevel } from "../domain/settings/effort-level.ts";
import type { ServerMessage } from "../domain/message/server-message.ts";
import type { Conversation } from "./conversation.ts";
import { ExchangeKind } from "./exchange-kind.ts";
import { ExchangeStatus } from "./exchange-status.ts";
import type { Exchange } from "./exchange.ts";
import { failExchange } from "./fail-exchange.ts";
import { holdsUpQueue } from "./holds-up-queue.ts";
import { isUnfinished } from "./is-unfinished.ts";
import { readCommand } from "./read-command.ts";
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
      setConversation((previous) => ({
        ...previous,
        exchanges: previous.exchanges.map(failIfUnfinished),
        startProblem: CONNECTION_LOST,
      }));
    });

    const disconnect = () => socket.close();
    const reloadWhenRestored = (event: PageTransitionEvent) => {
      if (event.persisted) {
        location.reload();
      }
    };
    window.addEventListener("pagehide", disconnect);
    window.addEventListener("pageshow", reloadWhenRestored);

    return () => {
      window.removeEventListener("pagehide", disconnect);
      window.removeEventListener("pageshow", reloadWhenRestored);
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

  const openSession = useCallback(
    (sessionId: string | undefined) => void send({ type: MessageType.OpenSession, sessionId }),
    [send],
  );

  const leaveSession = useCallback(() => void send({ type: MessageType.LeaveSession }), [send]);

  const setDraft = useCallback((draft: string) => setConversation((previous) => ({ ...previous, draft })), []);

  const sendInput = useCallback(
    (text: string) => {
      const command = readCommand(text);
      if (command === "") {
        return;
      }
      const id = crypto.randomUUID();
      const isSent = send(
        command === undefined
          ? { type: MessageType.Prompt, exchangeId: id, text }
          : { type: MessageType.RunCommand, exchangeId: id, command },
      );
      const kind = command === undefined ? ExchangeKind.Prompt : ExchangeKind.Command;
      setConversation((previous) => {
        const { exchanges } = previous;
        const status = exchanges.some(holdsUpQueue) ? ExchangeStatus.Queued : ExchangeStatus.Working;
        const exchange: Exchange = { id, kind, prompt: text, parts: [], status, startedAt: Date.now() };
        return {
          ...previous,
          exchanges: [isSent ? exchange : failIfUnfinished(exchange), ...exchanges],
          draft: "",
          suggestion: undefined,
        };
      });
    },
    [send],
  );

  const takeBack = useCallback((exchangeId: string) => void send({ type: MessageType.TakeBack, exchangeId }), [send]);

  const moveToBackground = useCallback(
    (exchangeId: string) => void send({ type: MessageType.MoveToBackground, exchangeId }),
    [send],
  );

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

  const chooseMode = useCallback((mode: ApprovalMode) => void send({ type: MessageType.ChooseMode, mode }), [send]);

  const chooseModel = useCallback(
    (model: string | undefined) => void send({ type: MessageType.ChooseModel, model }),
    [send],
  );

  const chooseEffort = useCallback(
    (effort: EffortLevel | undefined) => void send({ type: MessageType.ChooseEffort, effort }),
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
    openSession,
    leaveSession,
    setDraft,
    sendInput,
    moveToBackground,
    takeBack,
    stop,
    answerApproval,
    answerQuestion,
    chooseMode,
    chooseModel,
    chooseEffort,
    startReply,
    endReply,
  };
}

function failIfUnfinished(exchange: Exchange): Exchange {
  return isUnfinished(exchange) ? failExchange(exchange, CONNECTION_LOST, Date.now()) : exchange;
}
