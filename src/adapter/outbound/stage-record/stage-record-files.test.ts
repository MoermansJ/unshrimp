import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { StageRecordFiles } from "./stage-record-files.ts";

const stage = {
  id: "checkout-1",
  name: "Requirements",
  isAdHoc: false,
  status: "ongoing",
  repository: "shop-aiup",
  startedFrom: [],
  startedAt: "2026-12-25T10:00:00Z",
  checks: [{ name: "Structure", result: "not-run" }],
  sessions: ["s1"],
  commits: { before: "a1b2c3d" },
};

test("records are read, and a broken one is named (TS-007, TS-009)", async (t) => {
  const project = mkdtempSync(join(tmpdir(), "stage-records-"));
  t.after(() => rmSync(project, { recursive: true, force: true }));
  const records = new StageRecordFiles(project);
  assert.deepEqual(await records.read(), { records: [], unreadable: [] });
  mkdirSync(join(project, "stages"));
  const put = (name: string, text: string) => writeFileSync(join(project, "stages", name), text);
  put("checkout.json", JSON.stringify({ feature: "checkout", stages: [stage] }));
  put("half.json", '{ "feature": ');
  put("unknown.json", JSON.stringify({ feature: "unknown", stages: [{ ...stage, status: "paused" }] }));
  put("notes.txt", "no record");
  assert.deepEqual(await records.read(), {
    records: [{ feature: "checkout", stages: [stage] }],
    unreadable: ["stages/half.json", "stages/unknown.json"],
  });
});
