import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ClaudeCommands } from "./claude-commands.ts";
import { OutputFiles } from "./output-files.ts";
import type { AgentEvent } from "../../../../usecase/port/outbound/agent-event/agent-event.ts";
import { AgentEventKind } from "../../../../usecase/port/outbound/agent-event/agent-event-kind.ts";
import { CommandOutcomeKind } from "../../../../domain/command/command-outcome-kind.ts";

const done = { kind: CommandOutcomeKind.Exited, exitCode: 0 } as const;

function setUp(context: TestContext) {
  context.mock.timers.enable({ apis: ["setInterval"] });
  const root = mkdtempSync(join(tmpdir(), "unshrimp-test-"));
  context.after(() => rmSync(root, { recursive: true }));
  const tasks = join(root, "claude", "project", "s1", "tasks");
  mkdirSync(tasks, { recursive: true });
  const events: AgentEvent[] = [];
  const commands = new ClaudeCommands((event) => events.push(event), new OutputFiles(root));
  commands.useSession("s1");
  const outputOf = (commandId: string) =>
    events.flatMap((event) => (event.kind === AgentEventKind.CommandOutput && event.commandId === commandId ? [event.text] : []));
  const file = (taskId: string) => join(tasks, `${taskId}.output`);
  return { root, events, commands, outputOf, file, tick: () => context.mock.timers.tick(100) };
}

test("shows output while the command runs, and only what is missing when it ends (NFR-001)", (context) => {
  const { events, commands, outputOf, file, tick } = setUp(context);
  writeFileSync(file("old"), "from an earlier command");
  commands.start("c1", "ticks");
  writeFileSync(file("t1"), "tick 1\r\n");
  tick();
  appendFileSync(file("t1"), "tick 2\r\n");
  tick();
  assert.deepEqual(outputOf("c1"), ["tick 1\r\n", "tick 2\r\n"]);
  rmSync(file("t1"));
  commands.end("c1", { text: "tick 1\ntick 2\ntick 3", outcome: done });
  assert.equal(outputOf("c1").join("").replaceAll("\r", ""), "tick 1\ntick 2\ntick 3");
  assert.deepEqual(events.at(-1), { kind: AgentEventKind.CommandEnded, commandId: "c1", outcome: done });
});

test("never mixes up the output of commands that run side by side", (context) => {
  const { commands, outputOf, file, tick } = setUp(context);
  commands.start("c1", "one");
  commands.start("c2", "two");
  writeFileSync(file("t1"), "from two");
  writeFileSync(file("t2"), "from one");
  tick();
  assert.deepEqual([outputOf("c1"), outputOf("c2")], [[], []]);
  commands.useTask("c1", "t2");
  commands.useTask("c2", "t1");
  tick();
  assert.deepEqual([outputOf("c1"), outputOf("c2")], [["from one"], ["from two"]]);
});

test("without a file the output appears when the command ends", (context) => {
  const { commands, outputOf, tick } = setUp(context);
  commands.start("c1", "echo hi");
  tick();
  commands.end("c1", { text: "hi", outcome: done });
  assert.deepEqual(outputOf("c1"), ["hi"]);
});

test("shows long output in full, although Claude gets a shortened version (BR-022)", (context) => {
  const { root, commands, outputOf } = setUp(context);
  const fullOutputPath = join(root, "full.txt");
  writeFileSync(fullOutputPath, "x".repeat(100_000));
  commands.start("c1", "long");
  commands.end("c1", { text: "x…", fullOutputPath, outcome: done });
  assert.equal(outputOf("c1").join("").length, 100_000);
});

test("commands that are still open when Claude ends count as stopped", (context) => {
  const { events, commands } = setUp(context);
  commands.start("c1", "ping -t localhost");
  commands.endAll();
  assert.deepEqual(events.at(-1), {
    kind: AgentEventKind.CommandEnded,
    commandId: "c1",
    outcome: { kind: CommandOutcomeKind.Stopped },
  });
  assert.equal(commands.knows("c1"), false);
});

test("a command that is still being checked is shown once it runs (BR-037, TS-076)", (context) => {
  const { events, commands, outputOf, file, tick } = setUp(context);
  writeFileSync(file("old"), "from an earlier command");
  commands.expect("c1", "npm test");
  tick();
  assert.deepEqual(events, []);
  writeFileSync(file("t1"), "ok 1");
  tick();
  assert.deepEqual(events[0], { kind: AgentEventKind.CommandStarted, commandId: "c1", command: "npm test" });
  assert.deepEqual(outputOf("c1"), ["ok 1"]);
});

test("a command that was blocked or never started is not shown as run (BR-038)", (context) => {
  const { events, commands, file, tick } = setUp(context);
  commands.expect("c1", "git push --force");
  commands.forget("c1");
  commands.expect("c2", "npm publish");
  commands.end("c2", { text: "", outcome: { kind: CommandOutcomeKind.Stopped } });
  commands.expect("c3", "npm test");
  commands.endAll();
  writeFileSync(file("t1"), "from something else");
  tick();
  assert.deepEqual(events, []);
});
