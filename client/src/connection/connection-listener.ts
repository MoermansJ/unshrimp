import type { ServerMessage } from "../domain/message/server-message.ts";

export interface ConnectionListener {
  onMessage: (message: ServerMessage) => void;
  onLost: () => void;
}
