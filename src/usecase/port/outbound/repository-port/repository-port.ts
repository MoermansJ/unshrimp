import type { CommitRange } from "../../../../domain/stage/commit-range.ts";
import type { StageDiff } from "../../../../domain/stage/diff/stage-diff.ts";

export interface RepositoryPort {
  isFound(repository: string): Promise<boolean>;
  currentTree(repository: string, scope: string | undefined): Promise<string | undefined>;
  diff(repository: string, commits: CommitRange): Promise<StageDiff>;
}
