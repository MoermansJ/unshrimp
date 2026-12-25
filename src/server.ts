import { createServer } from "node:http";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { WebSocketServer } from "ws";
import { ConversationService } from "./usecase/conversation-service/conversation-service.ts";
import { SessionService } from "./usecase/session-service/session-service.ts";
import { ClaudeAgentGateway } from "./adapter/outbound/claude-agent-sdk/claude-agent-gateway.ts";
import { ClaudeSessionHistory } from "./adapter/outbound/claude-agent-sdk/history/claude-session-history.ts";
import { PowershellGateway } from "./adapter/outbound/powershell/powershell-gateway.ts";
import { SettingsFile } from "./adapter/outbound/settings-file/settings-file.ts";
import { handleConnection } from "./adapter/inbound/websocket/websocket-controller.ts";
import { createStaticFileHandler } from "./adapter/inbound/http/static-file-handler.ts";
import { createOwnOriginCheck } from "./adapter/inbound/websocket/own-origin-check.ts";
import { ClaudeSessionLog } from "./adapter/outbound/claude-agent-sdk/session-log/claude-session-log.ts";
import { GitRepositories } from "./adapter/outbound/git/git-repositories.ts";
import { RepositoryPlaces } from "./adapter/outbound/git/repository-places.ts";
import { ScanLog } from "./adapter/outbound/scan-log/scan-log.ts";
import { StageRecordFiles } from "./adapter/outbound/stage-record/stage-record-files.ts";
import { StageService } from "./usecase/stage-service/stage-service.ts";

const currentDir = dirname(fileURLToPath(import.meta.url));
const clientDistDir = join(currentDir, "../client/dist");
const developmentOrigins = process.argv.includes("--dev") ? ["http://localhost:5173"] : [];

const SHUTDOWN_MS = 4000;

const ownFolder = process.env.UNSHRIMP_FOLDER ?? join(homedir(), ".unshrimp");
const projectFolder = process.env.INIT_CWD ?? process.cwd();
const claude = new ClaudeAgentGateway(projectFolder, join(ownFolder, "outputs"));
const choices = new SettingsFile(join(ownFolder, "settings.json"));
const history = new ClaudeSessionHistory(projectFolder);
const shell = new PowershellGateway(projectFolder);
const places = new RepositoryPlaces(projectFolder, join(projectFolder, ".claude", "repositories.local.json"));
const claudeFolder = process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude");
const stageRecords = new StageRecordFiles(projectFolder);
const sessionLog = new ClaudeSessionLog(claudeFolder, places.shorten);
const scanLog = new ScanLog(join(ownFolder, "scans"));
const repositories = new GitRepositories(places);

const httpServer = createServer(createStaticFileHandler(clientDistDir));

const webSocketServer = new WebSocketServer({
  server: httpServer,
  path: "/ws",
  verifyClient: createOwnOriginCheck(httpServer, developmentOrigins),
});

webSocketServer.on("connection", (socket) => {
  handleConnection(
    socket,
    (page) =>
      new SessionService(
        history,
        (sessionId) => new ConversationService(claude, shell, choices, page, sessionId),
        page,
      ),
    (page) => new StageService(stageRecords, sessionLog, scanLog, repositories, page),
  );
});

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP", "SIGBREAK"]) {
  process.once(signal, () => {
    webSocketServer.clients.forEach((socket) => socket.terminate());
    httpServer.close();
    httpServer.closeAllConnections();
    setTimeout(() => process.exit(), SHUTDOWN_MS).unref();
  });
}

const port = Number(process.env.PORT ?? 3000);
httpServer.listen(port, "127.0.0.1", () => {
  console.log(`Unshrimp server listening on http://localhost:${port}`);
});
