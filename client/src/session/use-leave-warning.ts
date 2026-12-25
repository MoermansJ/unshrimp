import { useEffect } from "react";

export function useLeaveWarning(isBusy: boolean): void {
  useEffect(() => {
    if (!isBusy) {
      return;
    }
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isBusy]);
}
