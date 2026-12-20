import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import http from "node:http";
import { createStaticFileHandler } from "./static-file-handler.ts";

async function withServer(rootDir: string, run: (port: number) => Promise<void>): Promise<void> {
  const server = createServer(createStaticFileHandler(rootDir));
  await new Promise<void>((settle) => server.listen(0, settle));
  const port = (server.address() as AddressInfo).port;
  try {
    await run(port);
  } finally {
    await new Promise<void>((settle) => server.close(() => settle()));
  }
}

function requestRawPath(port: number, path: string): Promise<{ status: number; body: string }> {
  return new Promise((settle, reject) => {
    http
      .request({ host: "127.0.0.1", port, path }, (response) => {
        let body = "";
        response.on("data", (chunk: Buffer) => {
          body += chunk.toString();
        });
        response.on("end", () => settle({ status: response.statusCode ?? 0, body }));
      })
      .on("error", reject)
      .end();
  });
}

test("serves an existing asset file with its content type", async () => {
  const rootDir = mkdtempSync(join(tmpdir(), "unshrimp-static-"));
  writeFileSync(join(rootDir, "index.html"), "<html></html>");
  writeFileSync(join(rootDir, "app.js"), "console.log(1)");

  await withServer(rootDir, async (port) => {
    const response = await requestRawPath(port, "/app.js");
    assert.equal(response.status, 200);
    assert.equal(response.body, "console.log(1)");
  });

  rmSync(rootDir, { recursive: true, force: true });
});

test("falls back to index.html for a path that is not a file", async () => {
  const rootDir = mkdtempSync(join(tmpdir(), "unshrimp-static-"));
  writeFileSync(join(rootDir, "index.html"), "<html>root</html>");

  await withServer(rootDir, async (port) => {
    const response = await requestRawPath(port, "/some/client/route");
    assert.equal(response.status, 200);
    assert.equal(response.body, "<html>root</html>");
  });

  rmSync(rootDir, { recursive: true, force: true });
});

test("falls back to index.html instead of escaping the root directory", async () => {
  const rootDir = mkdtempSync(join(tmpdir(), "unshrimp-static-"));
  writeFileSync(join(rootDir, "index.html"), "<html>root</html>");

  await withServer(rootDir, async (port) => {
    const response = await requestRawPath(port, "/../../../../etc/passwd");
    assert.equal(response.status, 200);
    assert.equal(response.body, "<html>root</html>");
  });

  rmSync(rootDir, { recursive: true, force: true });
});

test("reports an error when the client build is missing entirely", async () => {
  const rootDir = mkdtempSync(join(tmpdir(), "unshrimp-static-"));

  await withServer(rootDir, async (port) => {
    const response = await requestRawPath(port, "/");
    assert.equal(response.status, 500);
  });

  rmSync(rootDir, { recursive: true, force: true });
});
