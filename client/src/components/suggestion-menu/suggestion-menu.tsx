import { useState } from "react";
import { Menu } from "../menu/menu.tsx";
import { useMenuKeys } from "../menu/use-menu-keys.ts";
import type { SuggestionMenuProps } from "./suggestion-menu-props.ts";

export function SuggestionMenu({ label, suggestions, onChoose }: SuggestionMenuProps) {
  const [marked, setMarked] = useState(0);
  useMenuKeys({
    isActive: true,
    count: suggestions.length,
    marked,
    onlyFromInput: true,
    onMark: setMarked,
    onEnter: () => onChoose(marked),
  });

  return (
    <div className="suggestions">
      <Menu label={label} options={suggestions.map((text) => ({ label: text }))} marked={marked} onChoose={onChoose} />
    </div>
  );
}
