import { test } from "node:test";
import assert from "node:assert/strict";
import { SettingsControl } from "./settings-control.ts";
import { ApprovalMode } from "../../domain/settings/approval-mode.ts";
import { EffortLevel } from "../../domain/settings/effort-level.ts";
import type { RememberedChoice } from "../../domain/settings/remembered-choice.ts";
import type { SessionSettings } from "../../domain/settings/session-settings.ts";
import type { AgentSession } from "../port/outbound/agent-port/agent-session.ts";

const levels = [EffortLevel.Low, EffortLevel.High];
const models = ["Sonnet", "Opus"].map((id) => ({ id, name: id, description: "", effortLevels: levels }));

function setUp(remembered: RememberedChoice = {}) {
  let stored = remembered;
  const inUse = { model: "Sonnet", effort: EffortLevel.Low };
  const failing = new Set<string>();
  const shown: { settings: SessionSettings; problem?: string }[] = [];
  const change = async (name: string, apply: () => void) => {
    if (failing.has(name)) {
      throw new Error("failed");
    }
    apply();
  };
  const session: Partial<AgentSession> = {
    setMode: () => change("mode", () => {}),
    setModel: (model) => change(model === "old-model" ? "model" : "", () => (inUse.model = model ?? "Sonnet")),
    setEffort: (effort) => change("effort", () => (inUse.effort = effort ?? EffortLevel.Low)),
    readSettings: async () => ({ models, model: models.find(({ id }) => id === inUse.model)!, effort: inUse.effort }),
  };
  const control = new SettingsControl(
    session as AgentSession,
    { load: () => stored, save: (choice) => (stored = JSON.parse(JSON.stringify(choice))) },
    (settings, problem) => shown.push({ settings, ...(problem && { problem }) }),
  );
  const last = () => {
    const { settings, problem } = shown.at(-1)!;
    return { mode: settings.mode, model: settings.agent?.model.name, effort: settings.agent?.effort, problem };
  };
  return { control, failing, last, stored: () => stored };
}

test("a session starts in Ask first with the remembered model and effort (BR-002, TS-043)", async () => {
  const { control, last } = setUp({ model: "Opus", effort: EffortLevel.High });
  await control.applyRemembered();
  assert.deepEqual(last(), { mode: ApprovalMode.AskFirst, model: "Opus", effort: EffortLevel.High, problem: undefined });
});

test("without a remembered choice the Claude settings count (BR-023, TS-044)", async () => {
  const { control, last, stored } = setUp({ model: "Opus" });
  await control.applyRemembered();
  await control.chooseModel(undefined);
  assert.equal(last().model, "Sonnet");
  assert.deepEqual(stored(), {});
});

test("a remembered model that no longer exists is replaced visibly (BR-021, TS-007)", async () => {
  const { control, failing, last } = setUp({ model: "old-model" });
  failing.add("model");
  await control.applyRemembered();
  assert.equal(last().model, "Sonnet");
  assert.match(last().problem!, /"old-model" is no longer available/);
});

test("a choice is remembered, except the mode (FR-017, C-004)", async () => {
  const { control, last, stored } = setUp();
  await control.chooseModel("Opus");
  await control.chooseEffort(EffortLevel.High);
  await control.chooseMode(ApprovalMode.Plan);
  assert.deepEqual(last(), { mode: ApprovalMode.Plan, model: "Opus", effort: EffortLevel.High, problem: undefined });
  assert.deepEqual(stored(), { model: "Opus", effort: EffortLevel.High });
});

test("a change that fails keeps showing and remembering what is in use (TS-042, TS-047)", async () => {
  const { control, failing, last, stored } = setUp();
  for (const name of ["mode", "model", "effort"]) {
    failing.add(name);
  }
  await control.chooseMode(ApprovalMode.AcceptEdits);
  assert.equal(last().mode, ApprovalMode.AskFirst);
  assert.match(last().problem!, /mode could not be changed/);
  await control.chooseModel("old-model");
  assert.equal(last().model, "Sonnet");
  assert.match(last().problem!, /model could not be changed/);
  await control.chooseEffort(EffortLevel.High);
  assert.equal(last().effort, EffortLevel.Low);
  assert.deepEqual(stored(), {});
});
