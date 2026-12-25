import type { ClientMessage } from "../domain/message/client-message.ts";
import type { ConnectionListener } from "./connection-listener.ts";

export interface Connection {
  send: (message: ClientMessage) => boolean;
  listen: (listener: ConnectionListener) => () => void;
}
