import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { WebSocketServer } from "ws";
import { ConversationService } from "./usecase/conversation-service/conversation-service.ts";
import { ClaudeAgentGateway } from "./adapter/outbound/claude-agent-sdk/claude-agent-gateway.ts";
import { handleConnection } from "./adapter/inbound/websocket/websocket-controller.ts";
import { createOwnOriginCheck } from "./adapter/inbound/websocket/own-origin-check.ts";

const currentDir = dirname(fileURLToPath(import.meta.url));
const indexHtml = readFileSync(join(currentDir, "../public/index.html"));

const httpServer = createServer((_request, response) => {
  response.writeHead(200, { "Content-Type": "text/html" });
  response.end(indexHtml);
});

const webSocketServer = new WebSocketServer({
  server: httpServer,
  verifyClient: createOwnOriginCheck(httpServer),
});
const conversationService = new ConversationService(new ClaudeAgentGateway());

webSocketServer.on("connection", (socket) => {
  handleConnection(socket, conversationService);
});

const port = Number(process.env.PORT ?? 3000);
httpServer.listen(port, "127.0.0.1", () => {
  console.log(`Unshrimp server listening on http://localhost:${port}`);
});
