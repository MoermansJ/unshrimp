import { useState } from "react";
import { IconName } from "../icon/icon-name.ts";
import { Icon } from "../icon/icon.tsx";
import { LineCounts } from "../numbered-diff/line-counts.tsx";
import { NumberedDiff } from "../numbered-diff/numbered-diff.tsx";
import type { ChangedFileItemProps } from "./changed-file-item-props.ts";

export function ChangedFileItem({ file }: ChangedFileItemProps) {
  const [isOpen, setIsOpen] = useState(false);
  const { path, isText, added, removed, hunks } = file;

  if (!isText) {
    return (
      <div className="step">
        <div className="step-head">
          <span className="step-subject cut">{path}</span>
          <span className="step-result">changed, not text</span>
        </div>
      </div>
    );
  }
  return (
    <div className="step">
      <button className="step-head" type="button" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
        <Icon name={isOpen ? IconName.Open : IconName.Closed} />
        <span className="step-subject cut" title={path}>
          {path}
        </span>
        <LineCounts added={added} removed={removed} />
      </button>
      {isOpen && <NumberedDiff hunks={hunks} />}
    </div>
  );
}
