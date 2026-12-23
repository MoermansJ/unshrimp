import { useState } from "react";
import { MenuKeyScope } from "../menu/menu-key-scope.ts";
import { Menu } from "../menu/menu.tsx";
import { useMenuKeys } from "../menu/use-menu-keys.ts";
import type { SuggestionMenuProps } from "./suggestion-menu-props.ts";

export function SuggestionMenu({ label, suggestions, hasKeys, onChoose }: SuggestionMenuProps) {
  const [marked, setMarked] = useState(0);
  useMenuKeys({
    isActive: hasKeys,
    scope: MenuKeyScope.Input,
    count: suggestions.length,
    marked,
    onMark: setMarked,
    onEnter: () => onChoose(marked),
  });

  return (
    <div className="suggestions">
      <Menu label={label} options={suggestions.map((text) => ({ label: text }))} marked={marked} onChoose={onChoose} />
    </div>
  );
}
