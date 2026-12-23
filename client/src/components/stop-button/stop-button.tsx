import type { StopButtonProps } from "./stop-button-props.ts";

export function StopButton({ hasShortcut, onStop }: StopButtonProps) {
  return (
    <button className="small-button stop-button" type="button" onClick={onStop}>
      Stop {hasShortcut && <kbd>Esc</kbd>}
    </button>
  );
}
