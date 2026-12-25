import { CheckResult } from "../../domain/stage/check-result.ts";
import { StageEntryKind } from "../../domain/stage/stage-entry-kind.ts";
import type { StageEntry } from "../../domain/stage/stage-entry.ts";
import { HookOutcomeKind } from "../../domain/stage/step/hook-outcome-kind.ts";
import { StepKind } from "../../domain/stage/step/step-kind.ts";
import { count } from "../../stages/count.ts";
import { IconName } from "../icon/icon-name.ts";
import { Icon } from "../icon/icon.tsx";
import type { StageHeaderProps } from "./stage-header-props.ts";

const SHORT_COMMIT = 7;

const CHECKS: Record<CheckResult, { icon: IconName; text?: string }> = {
  [CheckResult.Passed]: { icon: IconName.Check },
  [CheckResult.Failed]: { icon: IconName.Cross, text: "failed" },
  [CheckResult.NotRun]: { icon: IconName.Circle, text: "not yet" },
  [CheckResult.OutOfDate]: { icon: IconName.Cross, text: "out of date" },
  [CheckResult.Waiting]: { icon: IconName.Circle, text: "waiting for you" },
};

export function StageHeader({ stage, isDiffShown, onToggleDiff }: StageHeaderProps) {
  const { name, status, needsReviewer, checks, turnCount, violationCount, repository, commits, startedFrom } = stage;
  const { before, after } = commits;
  const unscannedCount = countUnscanned(stage.entries);

  return (
    <header className="stage-header">
      <div className="stage-title">
        <h2>{name}</h2>
        <span className={`stage-state ${needsReviewer ? "needs-you" : status}`}>
          {needsReviewer ? "waiting for you" : status}
        </span>
        <ul className="stage-checks" aria-label="Checks">
          {checks.map((check) => {
            const isTooEarly = check.result === CheckResult.Waiting && !needsReviewer;
            const { icon, text } = CHECKS[isTooEarly ? CheckResult.NotRun : check.result];
            return (
              <li key={check.name} className={isTooEarly ? CheckResult.NotRun : check.result}>
                <Icon name={icon} />
                {check.name}
                {text !== undefined && <span className="check-result">{text}</span>}
              </li>
            );
          })}
        </ul>
      </div>
      <div className="stage-facts">
        <span>{count(turnCount, "turn")}</span>
        <span>{count(violationCount, "violation")}</span>
        {unscannedCount > 0 && <span className="warning">{count(unscannedCount, "change")} not scanned</span>}
        <span>
          {repository}{" "}
          <button
            className="commit-range"
            type="button"
            aria-expanded={isDiffShown}
            title={isDiffShown ? "Show the turns" : "Show everything that changed"}
            onClick={onToggleDiff}
          >
            {before.slice(0, SHORT_COMMIT)} → {after?.slice(0, SHORT_COMMIT) ?? "working tree"}
          </button>
        </span>
        {startedFrom.length > 0 && <span>started from {startedFrom.join(", ")}</span>}
      </div>
      {!stage.isRepositoryFound && (
        <p className="stage-note warning">
          It is not known where {repository} is on this computer. Add it to .claude/repositories.local.json to see the
          diff of the stage.
        </p>
      )}
    </header>
  );
}

function countUnscanned(entries: StageEntry[]): number {
  const steps = entries.flatMap((entry) => (entry.kind === StageEntryKind.Turn ? entry.steps : []));
  return steps.filter((step) => step.kind === StepKind.Hook && step.outcome.kind === HookOutcomeKind.NotScanned).length;
}
