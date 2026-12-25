import { useCallback, useEffect, useMemo, useRef } from "react";
import type { ClientMessage } from "../domain/message/client-message.ts";
import type { ServerMessage } from "../domain/message/server-message.ts";
import type { ConnectionListener } from "./connection-listener.ts";
import type { Connection } from "./connection.ts";

export function useConnection(): Connection {
  const socketRef = useRef<WebSocket | null>(null);
  const listenersRef = useRef(new Set<ConnectionListener>());

  useEffect(() => {
    const listeners = listenersRef.current;
    const socket = new WebSocket(`ws://${location.host}/ws`);
    socketRef.current = socket;

    socket.addEventListener("message", (event) => {
      const message = JSON.parse(event.data as string) as ServerMessage;
      listeners.forEach((listener) => listener.onMessage(message));
    });
    socket.addEventListener("close", () => listeners.forEach((listener) => listener.onLost()));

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

  const listen = useCallback((listener: ConnectionListener) => {
    listenersRef.current.add(listener);
    return () => void listenersRef.current.delete(listener);
  }, []);

  return useMemo(() => ({ send, listen }), [send, listen]);
}
