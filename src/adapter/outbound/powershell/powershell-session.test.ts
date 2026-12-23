import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { PowershellSession } from "./powershell-session.ts";
import { CommandOutcomeKind } from "../../../domain/command/command-outcome-kind.ts";
import type { CommandOutcome } from "../../../domain/command/command-outcome.ts";
import type { ShellCommand } from "../../../usecase/port/outbound/shell-port/shell-command.ts";

const stopped = { kind: CommandOutcomeKind.Stopped };
const exited = (exitCode: number) => ({ kind: CommandOutcomeKind.Exited, exitCode });

function openShell(context: TestContext) {
  const folder = realpathSync.native(mkdtempSync(join(tmpdir(), "unshrimp-shell-")));
  const session = new PowershellSession(folder);
  context.after(async () => {
    session.close();
    await sleep(600);
    rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  });
  function start(command: string) {
    const pieces: { text: string; at: number }[] = [];
    let shellCommand!: ShellCommand;
    const ended = new Promise<CommandOutcome>((onEnd) => {
      shellCommand = session.run(command, { onOutput: (text) => pieces.push({ text, at: Date.now() }), onEnd });
    });
    const output = () => pieces.map(({ text }) => text).join("");
    const shows = async (text: string) => {
      while (!output().includes(text)) {
        await sleep(20);
      }
    };
    return { ended, pieces, output, shows, stop: () => shellCommand.stop(), toBackground: () => shellCommand.moveToBackground() };
  }
  async function run(command: string) {
    const running = start(command);
    const outcome = await running.ended;
    return { output: running.output().trim(), outcome };
  }
  return { folder, start, run };
}

const options = { concurrency: true, timeout: 30_000 };

test("PowerShell", options, async (group) => {
  await Promise.all([
    group.test("folder, environment and variables carry over (BR-008, TS-013)", async (context) => {
      const { folder, run } = openShell(context);
      mkdirSync(join(folder, "client"));
      await run("cd client");
      await run('$env:COLOR = "red"');
      await run('$name = "é ✓"');
      assert.deepEqual(await run('echo "$pwd $env:COLOR $name"'), {
        output: `${join(folder, "client")} red é ✓`,
        outcome: exited(0),
      });
    }),

    group.test("reports how a command ended (BR-007, TS-010, TS-022)", async (context) => {
      const { run } = openShell(context);
      assert.deepEqual(await run("echo hello"), { output: "hello", outcome: exited(0) });
      assert.deepEqual((await run("cmd /c exit 3")).outcome, exited(3));
      assert.deepEqual((await run("Get-Item no-such-file")).outcome, exited(1));
      const typo = await run("echo (");
      assert.deepEqual(typo.outcome, exited(1));
      assert.doesNotMatch(typo.output, /unshrimp/);
      assert.deepEqual((await run('cmd /c "echo out& echo err 1>&2& echo last"')).output.split(/\s+/), ["out", "err", "last"]);
    }),

    group.test("a shell that is left with exit is replaced by a new one", async (context) => {
      const { folder, run } = openShell(context);
      assert.deepEqual((await run("exit 7")).outcome, exited(7));
      assert.equal((await run("echo $pwd.Path")).output, folder);
    }),

    group.test("shows output within 200 ms (NFR-001, TS-012)", async (context) => {
      const { folder, start, run } = openShell(context);
      const milliseconds = "[DateTimeOffset]::Now.ToUnixTimeMilliseconds()";
      writeFileSync(join(folder, "ticks.ps1"), `1..3 | ForEach-Object { ${milliseconds}; Start-Sleep -Milliseconds 300 }`);
      await run("echo ready");
      const ticks = start("./ticks.ps1");
      await ticks.ended;
      assert.equal(ticks.pieces.length, 3);
      for (const { text, at } of ticks.pieces) {
        assert.ok(at - Number(text) < 200, `${at - Number(text)} ms`);
      }
    }),

    group.test("a stopped command keeps its output, and the next one runs in the same folder (TS-017)", async (context) => {
      const { folder, start, run } = openShell(context);
      mkdirSync(join(folder, "client"));
      await run("cd client");
      const ping = start("ping -t localhost; echo after");
      await ping.shows("::1");
      ping.stop();
      assert.deepEqual(await ping.ended, stopped);
      assert.doesNotMatch(ping.output(), /after/);
      assert.equal((await run("echo $pwd.Path")).output, join(folder, "client"));
    }),

    group.test("a command that waits for input runs until it is stopped (TS-018)", async (context) => {
      const { start, run } = openShell(context);
      const question = start("node -e \"process.stdout.write('name? '); process.stdin.on('data', () => process.exit())\"");
      await question.shows("name?");
      question.stop();
      assert.deepEqual(await question.ended, stopped);
      assert.equal((await run("echo next")).output, "next");
    }),

    group.test("a command in the background lets the next one run in the same folder (TS-021)", async (context) => {
      const { folder, start, run } = openShell(context);
      mkdirSync(join(folder, "client"));
      await run("cd client");
      const server = start("cd ..; ping -t localhost");
      await server.shows("::1");
      server.toBackground();
      assert.equal((await run("echo $pwd.Path")).output, join(folder, "client"));
      const shown = server.output().length;
      while (server.output().length === shown) {
        await sleep(50);
      }
      server.stop();
      assert.deepEqual(await server.ended, stopped);
      assert.equal((await run("echo next")).output, "next");
    }),
  ]);
});
