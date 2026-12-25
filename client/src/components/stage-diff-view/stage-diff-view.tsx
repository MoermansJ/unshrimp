import { StageDiffKind } from "../../domain/stage/diff/stage-diff-kind.ts";
import { ChangedFileItem } from "./changed-file-item.tsx";
import type { StageDiffViewProps } from "./stage-diff-view-props.ts";

export function StageDiffView({ diff }: StageDiffViewProps) {
  if (diff === undefined) {
    return <p className="stage-note">Loading…</p>;
  }
  switch (diff.kind) {
    case StageDiffKind.CommitMissing:
      return (
        <p className="stage-note warning">
          The diff is not available, because a commit of this stage no longer exists. This can happen after a squash
          merge.
        </p>
      );
    case StageDiffKind.RepositoryMissing:
      return (
        <p className="stage-note warning">
          The diff is not available, because it is not known where the repository is on this computer.
        </p>
      );
    case StageDiffKind.Files:
      return diff.files.length === 0 ? (
        <p className="stage-note">Nothing changed in this stage.</p>
      ) : (
        <div className="changed-files">
          {diff.files.map((file) => (
            <ChangedFileItem key={file.path} file={file} />
          ))}
        </div>
      );
  }
}
