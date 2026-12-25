import { createHash } from "node:crypto";
import type { CommitRange } from "../../../domain/stage/commit-range.ts";
import { StageDiffKind } from "../../../domain/stage/diff/stage-diff-kind.ts";
import type { StageDiff } from "../../../domain/stage/diff/stage-diff.ts";
import type { RepositoryPort } from "../../../usecase/port/outbound/repository-port/repository-port.ts";
import { parsePatch } from "./parse-patch.ts";
import type { RepositoryPlaces } from "./repository-places.ts";
import { runGit } from "./run-git.ts";
import { withWorkingTreeIndex } from "./working-tree-index.ts";

const COMMIT = /^[0-9a-f]{7,64}$/;
const RECORDS = "stages";
const DIFF = ["diff", "--no-color", "--no-ext-diff", "--no-textconv", "--no-renames", "--src-prefix=a/", "--dst-prefix=b/"];

export class GitRepositories implements RepositoryPort {
  constructor(private readonly places: RepositoryPlaces) {}

  async isFound(repository: string): Promise<boolean> {
    return this.places.find(repository) !== undefined;
  }

  async currentTree(repository: string, scope: string | undefined): Promise<string | undefined> {
    const folder = this.places.find(repository);
    if (folder === undefined) {
      return undefined;
    }
    const files = await withWorkingTreeIndex(folder, (env) =>
      runGit(folder, ["ls-files", "--stage", "-z", "--full-name", "--", `:/${scope ?? ""}`], env),
    );
    const isRecord = (file: string) => this.places.holdsRecords(repository) && file.split("\t")[1]?.startsWith(`${RECORDS}/`);
    const kept = files.split("\0").filter((file) => file !== "" && !isRecord(file));
    return createHash("sha256").update(kept.sort().join("\n")).digest("hex");
  }

  async diff(repository: string, { before, after }: CommitRange): Promise<StageDiff> {
    const folder = this.places.find(repository);
    if (folder === undefined) {
      return { kind: StageDiffKind.RepositoryMissing };
    }
    for (const commit of [before, ...(after === undefined ? [] : [after])]) {
      if (!COMMIT.test(commit) || !(await exists(folder, commit))) {
        return { kind: StageDiffKind.CommitMissing };
      }
    }
    const paths = ["--", ":/", ...(this.places.holdsRecords(repository) ? [`:(exclude,top)${RECORDS}`] : [])];
    const patch =
      after === undefined
        ? await withWorkingTreeIndex(folder, (env) => runGit(folder, [...DIFF, "--cached", before, ...paths], env))
        : await runGit(folder, [...DIFF, before, after, ...paths]);
    return { kind: StageDiffKind.Files, files: parsePatch(patch) };
  }
}

async function exists(folder: string, commit: string): Promise<boolean> {
  return runGit(folder, ["cat-file", "-e", `${commit}^{commit}`]).then(
    () => true,
    () => false,
  );
}
