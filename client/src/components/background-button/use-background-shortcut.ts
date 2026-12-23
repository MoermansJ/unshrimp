import { useEffect } from "react";

export function useBackgroundShortcut(exchangeId: string | undefined, onMove: (exchangeId: string) => void): void {
  useEffect(() => {
    if (exchangeId === undefined) {
      return;
    }
    const move = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.key.toLowerCase() === "b" && !event.repeat) {
        event.preventDefault();
        onMove(exchangeId);
      }
    };
    window.addEventListener("keydown", move);
    return () => window.removeEventListener("keydown", move);
  }, [exchangeId, onMove]);
}
