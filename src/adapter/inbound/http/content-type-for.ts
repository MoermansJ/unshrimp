import { extname } from "node:path";

const CONTENT_TYPE_BY_EXTENSION: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

const DEFAULT_CONTENT_TYPE = "application/octet-stream";

export function contentTypeFor(filePath: string): string {
  return CONTENT_TYPE_BY_EXTENSION[extname(filePath)] ?? DEFAULT_CONTENT_TYPE;
}
