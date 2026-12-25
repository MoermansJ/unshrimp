import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ScanLog } from "./scan-log.ts";

test("the scans of the sessions are read, and what cannot be read is left out (BR-021, BR-022)", async (t) => {
  const folder = mkdtempSync(join(tmpdir(), "scan-log-"));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const scan = (id: string, sessionId: string) => ({ id, hook: "ast-grep-scan", sessionId, time: 1, file: "a.ts", findings: [] });
  const keep = (sessionId: string, day: string, lines: string[]) => {
    mkdirSync(join(folder, sessionId), { recursive: true });
    writeFileSync(join(folder, sessionId, `${day}.jsonl`), lines.join("\n"));
  };
  keep("s1", "2026-12-24", [JSON.stringify(scan("1", "s1")), "{half", JSON.stringify({ id: "x" })]);
  keep("s1", "2026-12-25", [JSON.stringify(scan("2", "s1"))]);
  keep("s2", "2026-12-25", [JSON.stringify(scan("3", "s2"))]);
  const log = new ScanLog(folder);
  assert.deepEqual(await log.read(["s1", "s3", "../s2"]), [scan("1", "s1"), scan("2", "s1")]);
});
