import { IconName } from "../icon/icon-name.ts";
import { Icon } from "../icon/icon.tsx";
import type { ViewSwitchProps } from "./view-switch-props.ts";
import { View } from "./view.ts";

const ICONS = { [View.Cli]: IconName.Terminal, [View.Stages]: IconName.Stages };

export function ViewSwitch({ view, onChoose }: ViewSwitchProps) {
  return (
    <div className="view-switch" role="group" aria-label="View">
      {Object.values(View).map((each) => (
        <button key={each} type="button" aria-pressed={each === view} onClick={() => onChoose(each)}>
          <Icon name={ICONS[each]} />
          {each}
        </button>
      ))}
    </div>
  );
}
