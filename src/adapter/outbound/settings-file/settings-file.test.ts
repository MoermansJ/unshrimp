import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SettingsFile } from "./settings-file.ts";
import { EffortLevel } from "../../../domain/settings/effort-level.ts";

function setUp(context: TestContext) {
  const folder = mkdtempSync(join(tmpdir(), "unshrimp-settings-"));
  context.after(() => rmSync(folder, { recursive: true }));
  const path = join(folder, ".unshrimp", "settings.json");
  return { path, file: new SettingsFile(path) };
}

test("remembers the model and effort, and can forget them again (FR-017, TS-043, TS-044)", (context) => {
  const { path, file } = setUp(context);
  assert.deepEqual(file.load(), {});
  file.save({ model: "opus", effort: EffortLevel.High });
  assert.deepEqual(new SettingsFile(path).load(), { model: "opus", effort: EffortLevel.High });
  file.save({ effort: EffortLevel.High });
  assert.deepEqual(new SettingsFile(path).load(), { effort: EffortLevel.High });
});

test("ignores a damaged file or unknown values, and keeps other settings", (context) => {
  const { path, file } = setUp(context);
  file.save({});
  writeFileSync(path, "{ not json");
  assert.deepEqual(file.load(), {});
  writeFileSync(path, JSON.stringify({ model: 5, effort: "huge", other: true }));
  assert.deepEqual(file.load(), {});
  file.save({ model: "opus" });
  assert.deepEqual(JSON.parse(readFileSync(path, "utf8")), { model: "opus", other: true });
});
