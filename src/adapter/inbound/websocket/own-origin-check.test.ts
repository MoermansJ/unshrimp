import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { WebSocket, WebSocketServer } from "ws";
import { createOwnOriginCheck } from "./own-origin-check.ts";

const httpServer = createServer();
const webSocketServer = new WebSocketServer({
  server: httpServer,
  verifyClient: createOwnOriginCheck(httpServer),
});
let port: number;
let accepted = 0;

webSocketServer.on("connection", () => {
  accepted += 1;
});

before(async () => {
  httpServer.listen(0, "127.0.0.1");
  await once(httpServer, "listening");
  port = (httpServer.address() as AddressInfo).port;
});

after(() => {
  webSocketServer.close();
  httpServer.close();
});

function connect(origin?: string): Promise<"accepted" | "refused"> {
  const socket = new WebSocket(`ws://127.0.0.1:${port}`, { origin });
  return new Promise((resolve) => {
    socket.on("open", () => {
      socket.close();
      resolve("accepted");
    });
    socket.on("error", () => resolve("refused"));
  });
}

test("accepts the app's own page on localhost and 127.0.0.1", async () => {
  assert.equal(await connect(`http://localhost:${port}`), "accepted");
  assert.equal(await connect(`http://127.0.0.1:${port}`), "accepted");
});

test("accepts the development page only when it is passed in", () => {
  const info = { req: { headers: { origin: "http://localhost:5173" } } as IncomingMessage };

  assert.equal(createOwnOriginCheck(httpServer)(info), false);
  assert.equal(createOwnOriginCheck(httpServer, ["http://localhost:5173"])(info), true);
});

test("refuses every other origin, and a missing one, before a connection opens", async () => {
  const acceptedBefore = accepted;

  assert.equal(await connect("https://example.com"), "refused");
  assert.equal(await connect(`http://example.com:${port}`), "refused");
  assert.equal(await connect(`http://localhost:${port + 1}`), "refused");
  assert.equal(await connect(`http://localhost:${port}.example.com`), "refused");
  assert.equal(await connect("null"), "refused");
  assert.equal(await connect(), "refused");

  assert.equal(accepted, acceptedBefore);
});
