import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { WebSocketServer } from "ws";
import { ConversationService } from "./usecase/conversation-service/conversation-service.ts";
import { ClaudeAgentGateway } from "./adapter/outbound/claude-agent-sdk/claude-agent-gateway.ts";
import { handleConnection } from "./adapter/inbound/websocket/websocket-controller.ts";
import { createStaticFileHandler } from "./adapter/inbound/http/static-file-handler.ts";
import { createOwnOriginCheck } from "./adapter/inbound/websocket/own-origin-check.ts";

const currentDir = dirname(fileURLToPath(import.meta.url));
const clientDistDir = join(currentDir, "../client/dist");
const developmentOrigins = process.argv.includes("--dev") ? ["http://localhost:5173"] : [];

const httpServer = createServer(createStaticFileHandler(clientDistDir));

const webSocketServer = new WebSocketServer({
  server: httpServer,
  path: "/ws",
  verifyClient: createOwnOriginCheck(httpServer, developmentOrigins),
});
const conversationService = new ConversationService(new ClaudeAgentGateway());

webSocketServer.on("connection", (socket) => {
  handleConnection(socket, conversationService);
});

const port = Number(process.env.PORT ?? 3000);
httpServer.listen(port, "127.0.0.1", () => {
  console.log(`Unshrimp server listening on http://localhost:${port}`);
});
