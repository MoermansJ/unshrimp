import { copyFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { runGit } from "./run-git.ts";

export async function withWorkingTreeIndex<Result>(
  folder: string,
  use: (env: Record<string, string>) => Promise<Result>,
): Promise<Result> {
  const scratch = await mkdtemp(join(tmpdir(), "unshrimp-git-"));
  try {
    const paths = await runGit(folder, ["rev-parse", "--git-path", "index", "--git-path", "objects"]);
    const [index = "", objects = ""] = paths.trim().split(/\r?\n/).map((path) => resolve(folder, path));
    const env = { GIT_INDEX_FILE: join(scratch, "index"), GIT_OBJECT_DIRECTORY: join(scratch, "objects") };
    const withObjects = { ...env, GIT_ALTERNATE_OBJECT_DIRECTORIES: objects };
    await mkdir(env.GIT_OBJECT_DIRECTORY);
    await copyFile(index, env.GIT_INDEX_FILE).catch(() => runGit(folder, ["read-tree", "HEAD"], withObjects));
    await runGit(folder, ["add", "--all", "--", ":/"], env);
    return await use(withObjects);
  } finally {
    await rm(scratch, { recursive: true, force: true, maxRetries: 3 }).catch(() => undefined);
  }
}
