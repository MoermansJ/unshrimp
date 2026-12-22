import { createReadStream, existsSync, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { resolve, sep } from "node:path";
import { contentTypeFor } from "./content-type-for.ts";

export function createStaticFileHandler(
  rootDir: string,
): (request: IncomingMessage, response: ServerResponse) => void {
  return (request, response) => {
    const filePath = resolveFilePath(rootDir, request.url ?? "/");
    if (isFile(filePath)) {
      sendFile(response, filePath);
      return;
    }

    const indexPath = resolve(rootDir, "index.html");
    if (isFile(indexPath)) {
      sendFile(response, indexPath);
      return;
    }

    response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Client build not found. Run `npm run build` in client/.");
  };
}

function resolveFilePath(rootDir: string, requestUrl: string): string {
  const resolvedRoot = resolve(rootDir);
  const pathname = decodeURIComponent(requestUrl.split("?")[0] ?? "/");
  const resolvedPath = resolve(resolvedRoot, `.${pathname}`);
  const staysWithinRoot = resolvedPath === resolvedRoot || resolvedPath.startsWith(resolvedRoot + sep);
  return staysWithinRoot ? resolvedPath : resolve(resolvedRoot, "index.html");
}

function isFile(filePath: string): boolean {
  return existsSync(filePath) && statSync(filePath).isFile();
}

function sendFile(response: ServerResponse, filePath: string): void {
  response.writeHead(200, { "Content-Type": contentTypeFor(filePath) });
  createReadStream(filePath).pipe(response);
}
