import type { IncomingMessage, Server } from "node:http";
import type { AddressInfo } from "node:net";

export function createOwnOriginCheck(httpServer: Server): (info: { req: IncomingMessage }) => boolean {
  return ({ req }) => {
    const { port } = httpServer.address() as AddressInfo;
    const ownOrigins = [`http://localhost:${port}`, `http://127.0.0.1:${port}`];
    return req.headers.origin !== undefined && ownOrigins.includes(req.headers.origin);
  };
}
