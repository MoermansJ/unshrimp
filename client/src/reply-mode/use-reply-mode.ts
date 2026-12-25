import { useEffect, useRef } from "react";

const QUIET_MS = 500;

export function useReplyMode(questionId: string | undefined, startReply: () => void, endReply: () => void): void {
  const lastKeyAt = useRef(-Infinity);

  useEffect(() => {
    const noteKey = () => (lastKeyAt.current = performance.now());
    window.addEventListener("keydown", noteKey, { capture: true });
    return () => window.removeEventListener("keydown", noteKey, { capture: true });
  }, []);

  useEffect(() => {
    if (questionId === undefined) {
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const startWhenQuiet = () => {
      const quietFor = performance.now() - lastKeyAt.current;
      if (quietFor >= QUIET_MS) {
        startReply();
      } else {
        timer = setTimeout(startWhenQuiet, QUIET_MS - quietFor);
      }
    };
    startWhenQuiet();
    return () => {
      clearTimeout(timer);
      endReply();
    };
  }, [questionId, startReply, endReply]);
}
