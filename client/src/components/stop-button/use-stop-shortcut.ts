import { useEffect } from "react";

export function useStopShortcut(exchangeId: string | undefined, onStop: (exchangeId: string) => void): void {
  useEffect(() => {
    if (exchangeId === undefined) {
      return;
    }
    const stop = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.repeat && !event.isComposing) {
        event.preventDefault();
        onStop(exchangeId);
      }
    };
    window.addEventListener("keydown", stop);
    return () => window.removeEventListener("keydown", stop);
  }, [exchangeId, onStop]);
}
