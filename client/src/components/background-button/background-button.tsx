import type { BackgroundButtonProps } from "./background-button-props.ts";

export function BackgroundButton({ onMove }: BackgroundButtonProps) {
  return (
    <button className="small-button" type="button" onClick={onMove}>
      Move to background <kbd>Ctrl+B</kbd>
    </button>
  );
}
