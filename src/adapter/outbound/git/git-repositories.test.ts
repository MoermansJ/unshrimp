import { test } from "node:test";
import type { TestContext } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { StageDiffKind } from "../../../domain/stage/diff/stage-diff-kind.ts";
import type { StageDiff } from "../../../domain/stage/diff/stage-diff.ts";
import { GitRepositories } from "./git-repositories.ts";
import { RepositoryPlaces } from "./repository-places.ts";

function setUp(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), "git-repositories-"));
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 3 }));
  const project = join(root, "shop-aiup");
  const shop = join(root, "shop");
  const put = (folder: string, name: string, content: string | Buffer) => {
    mkdirSync(dirname(join(folder, name)), { recursive: true });
    writeFileSync(join(folder, name), content);
  };
  const git = (folder: string, ...args: string[]) => execFileSync("git", args, { cwd: folder, encoding: "utf8", stdio: "pipe" }).trim();
  const commit = (folder: string) => {
    git(folder, "add", "-A");
    git(folder, "-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-qm", "work");
    return git(folder, "rev-parse", "HEAD");
  };
  put(root, "places.json", JSON.stringify({ shop, moved: join(root, "moved") }));
  for (const folder of [project, shop]) {
    put(folder, "price.ts", "one\ntwo\nthree\n");
    git(folder, "init", "-q");
    commit(folder);
  }
  const places = new RepositoryPlaces(project, join(root, "places.json"));
  return { root, project, shop, put, git, commit, places, repositories: new GitRepositories(places) };
}

const summaryOf = (diff: StageDiff) =>
  diff.kind === StageDiffKind.Files ? diff.files.map(({ path, isText, added, removed }) => [path, isText, added, removed]) : diff.kind;

function contentsOf(folder: string): string[] {
  const names = readdirSync(folder, { recursive: true, encoding: "utf8" }).filter((name) => statSync(join(folder, name)).isFile());
  return names.map((name) => `${name} ${statSync(join(folder, name)).mtimeMs} ${readFileSync(join(folder, name), "base64")}`);
}

test("the diff between two commits has every file, also one that is not text (TS-031, TS-034, BR-013)", async (t) => {
  const { shop, put, git, commit, repositories } = setUp(t);
  const before = git(shop, "rev-parse", "HEAD");
  put(shop, "price.ts", "one\n2\nthree\n++ four\n");
  put(shop, "naïve name.ts", "new\n");
  put(shop, "logo.png", Buffer.from([0, 1, 2, 0]));
  const after = commit(shop);
  const diff = await repositories.diff("shop", { before, after });
  assert.deepEqual(summaryOf(diff), [["logo.png", false, 0, 0], ["naïve name.ts", true, 1, 0], ["price.ts", true, 2, 1]]);
  assert.deepEqual(
    diff.kind === StageDiffKind.Files && diff.files[2]?.hunks[0]?.lines.map(({ text, oldNumber, newNumber }) => [text, oldNumber, newNumber]),
    [["one", 1, 1], ["two", 2, undefined], ["2", undefined, 2], ["three", 3, 3], ["++ four", undefined, 4]],
  );
  assert.deepEqual(summaryOf(await repositories.diff("shop", { before: after, after })), []);
});

test("the diff of an ongoing stage has uncommitted and new files, and leaves no trace (TS-032, BR-004, BR-013)", async (t) => {
  const { shop, put, git, commit, repositories } = setUp(t);
  const before = git(shop, "rev-parse", "HEAD");
  put(shop, "committed.ts", "a\n");
  commit(shop);
  put(shop, "price.ts", "one\n");
  put(shop, "folder/new.ts", "b\n");
  const contents = contentsOf(shop);
  assert.deepEqual(summaryOf(await repositories.diff("shop", { before })), [
    ["committed.ts", true, 1, 0],
    ["folder/new.ts", true, 1, 0],
    ["price.ts", true, 0, 2],
  ]);
  await repositories.currentTree("shop", undefined);
  assert.deepEqual(contentsOf(shop), contents);
});

test("a missing commit or repository is named (TS-010, TS-033)", async (t) => {
  const { shop, git, repositories } = setUp(t);
  const head = git(shop, "rev-parse", "HEAD");
  assert.equal(summaryOf(await repositories.diff("shop", { before: head, after: "0123456789" })), StageDiffKind.CommitMissing);
  assert.equal(summaryOf(await repositories.diff("shop", { before: "--output=x" })), StageDiffKind.CommitMissing);
  for (const name of ["moved", "unknown"]) {
    assert.equal(await repositories.isFound(name), false);
    assert.equal(summaryOf(await repositories.diff(name, { before: head })), StageDiffKind.RepositoryMissing);
  }
});

test("the state of the files stays the same when they are committed (TS-040, BR-014)", async (t) => {
  const { shop, put, commit, repositories } = setUp(t);
  const first = await repositories.currentTree("shop", undefined);
  put(shop, "price.ts", "one\n");
  put(shop, "docs/checkout/requirements.md", "x\n");
  const [changed, scoped] = await Promise.all([undefined, "docs/checkout"].map((scope) => repositories.currentTree("shop", scope)));
  assert.notEqual(changed, first);
  commit(shop);
  assert.equal(await repositories.currentTree("shop", undefined), changed);
  put(shop, "price.ts", "two\n");
  assert.equal(await repositories.currentTree("shop", "docs/checkout"), scoped);
});

test("the record itself is not part of a stage", async (t) => {
  const { project, put, git, repositories } = setUp(t);
  const before = git(project, "rev-parse", "HEAD");
  const first = await repositories.currentTree("shop-aiup", undefined);
  put(project, "stages/checkout.json", "{}");
  assert.equal(await repositories.currentTree("shop-aiup", undefined), first);
  assert.deepEqual(summaryOf(await repositories.diff("shop-aiup", { before })), []);
});

test("a path is shown from the folder of its repository", (t) => {
  const { root, shop, places } = setUp(t);
  assert.equal(places.shorten(join(shop, "src", "price.ts")), "src/price.ts");
  assert.equal(places.shorten(join(root, "notes.txt")), join(root, "notes.txt"));
});
