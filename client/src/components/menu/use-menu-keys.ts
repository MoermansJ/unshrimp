import { useEffect, useEffectEvent } from "react";
import { MenuKeyScope } from "./menu-key-scope.ts";
import type { MenuKeys } from "./menu-keys.ts";

export function useMenuKeys(keys: MenuKeys): void {
  const { isActive } = keys;

  const handleKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.isComposing || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey || !canUseKeys(event, keys)) {
      return;
    }
    if (runKey(event.key, event.repeat, keys)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  });

  useEffect(() => {
    if (!isActive) {
      return;
    }
    const listener = (event: KeyboardEvent) => handleKey(event);
    window.addEventListener("keydown", listener, { capture: true });
    return () => window.removeEventListener("keydown", listener, { capture: true });
  }, [isActive]);
}

function canUseKeys({ target }: KeyboardEvent, { scope }: MenuKeys): boolean {
  if (!(target instanceof HTMLElement) || scope === MenuKeyScope.Everywhere) {
    return true;
  }
  return scope === MenuKeyScope.Input ? target.matches("textarea, body") : !target.matches("button, input, select, a");
}

function runKey(key: string, isRepeat: boolean, keys: MenuKeys): boolean {
  const { count, marked, hasNumbers, onMark, onEnter, onNumber, onSpace, onEscape } = keys;
  if (key === "ArrowDown" || key === "ArrowUp") {
    onMark((marked + (key === "ArrowDown" ? 1 : count - 1)) % count);
    return true;
  }
  const number = hasNumbers && /^[1-9]$/.test(key) ? Number(key) : 0;
  const run =
    key === "Enter"
      ? onEnter
      : key === " "
        ? onSpace
        : key === "Escape"
          ? onEscape
          : number >= 1 && number <= count && onNumber
            ? () => onNumber(number - 1)
            : undefined;
  if (run === undefined) {
    return false;
  }
  if (!isRepeat) {
    run();
  }
  return true;
}
