import { useEffect, useRef } from "react";
import { PickerList } from "./picker-list.tsx";
import type { PickerProps } from "./picker-props.ts";

export function Picker(props: PickerProps) {
  const { name, value, disabledReason, isOpen, onOpenChange } = props;
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const closeWhenOutside = ({ target }: PointerEvent) => {
      if (target instanceof Node && !pickerRef.current?.contains(target)) {
        onOpenChange(false);
      }
    };
    window.addEventListener("pointerdown", closeWhenOutside);
    return () => window.removeEventListener("pointerdown", closeWhenOutside);
  }, [isOpen, onOpenChange]);

  return (
    <div className="picker" ref={pickerRef}>
      <button
        className="small-button"
        type="button"
        aria-label={`${name}: ${value}`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        disabled={disabledReason !== undefined}
        title={disabledReason ?? name}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => onOpenChange(!isOpen)}
      >
        {value} <span aria-hidden="true">▾</span>
      </button>
      {isOpen && <PickerList {...props} />}
    </div>
  );
}
