import { useEffect } from "react";

export function useApprovalShortcuts(
  requestId: string | undefined,
  onAnswer: (requestId: string, approved: boolean) => void,
): void {
  useEffect(() => {
    if (requestId === undefined) {
      return;
    }
    const answer = (event: KeyboardEvent) => {
      const approves = event.key === "Enter" && event.ctrlKey;
      if (event.repeat || event.isComposing || !(approves || event.key === "Escape")) {
        return;
      }
      event.preventDefault();
      onAnswer(requestId, approves);
    };
    window.addEventListener("keydown", answer);
    return () => window.removeEventListener("keydown", answer);
  }, [requestId, onAnswer]);
}
