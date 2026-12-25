import type { ChangedFile } from "./changed-file.ts";
import type { StageDiffKind } from "./stage-diff-kind.ts";

export type StageDiff =
  | { kind: StageDiffKind.Files; files: ChangedFile[] }
  | { kind: StageDiffKind.CommitMissing | StageDiffKind.RepositoryMissing };
