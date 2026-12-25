import { MenuKeyScope } from "../menu/menu-key-scope.ts";
import { Menu } from "../menu/menu.tsx";
import { useMenuKeys } from "../menu/use-menu-keys.ts";
import type { SuggestionMenuProps } from "./suggestion-menu-props.ts";

const ONLY_OPTION = 0;

export function SuggestionMenu({ suggestion, hasKeys, onChoose }: SuggestionMenuProps) {
  useMenuKeys({
    isActive: hasKeys,
    scope: MenuKeyScope.Input,
    count: 1,
    marked: ONLY_OPTION,
    onMark: () => {},
    onEnter: onChoose,
  });

  return (
    <div className="suggestions">
      <Menu label="Suggested prompt" options={[{ label: suggestion }]} marked={ONLY_OPTION} onChoose={onChoose} />
    </div>
  );
}
