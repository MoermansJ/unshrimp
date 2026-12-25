import { useEffect, useRef, useState } from "react";
import { MenuKeyScope } from "../menu/menu-key-scope.ts";
import { Menu } from "../menu/menu.tsx";
import { useMenuKeys } from "../menu/use-menu-keys.ts";
import type { PickerProps } from "./picker-props.ts";

export function PickerList({ name, options, current, onOpenChange, onChoose }: PickerProps) {
  const [marked, setMarked] = useState(Math.max(current, 0));
  const listRef = useRef<HTMLDivElement>(null);

  function choose(index: number): void {
    if (options[index].isDisabled) {
      return;
    }
    onOpenChange(false);
    if (index !== current) {
      onChoose(index);
    }
  }

  useMenuKeys({
    isActive: true,
    scope: MenuKeyScope.Everywhere,
    count: options.length,
    marked,
    onMark: setMarked,
    onEnter: () => choose(marked),
    onEscape: () => onOpenChange(false),
  });

  useEffect(() => {
    listRef.current?.querySelector(".marked")?.scrollIntoView?.({ block: "nearest" });
  }, [marked]);

  return (
    <div className="picker-list" ref={listRef}>
      <Menu label={name} options={options} marked={marked} current={current} onChoose={choose} />
    </div>
  );
}
