import type { MenuProps } from "./menu-props.ts";

export function Menu({ label, options, marked, current = marked, selected, hasNumbers = false, onChoose }: MenuProps) {
  return (
    <div
      className="menu"
      role="listbox"
      aria-label={label}
      aria-multiselectable={selected !== undefined}
      onMouseDown={(event) => event.preventDefault()}
    >
      {options.map((option, index) => (
        <button
          key={option.id ?? option.label}
          className={`menu-option ${index === marked ? "marked" : ""}`}
          type="button"
          role="option"
          tabIndex={-1}
          disabled={option.isDisabled}
          aria-selected={selected ? selected.includes(index) : index === current}
          onClick={() => onChoose(index)}
        >
          <span className="menu-mark" aria-hidden="true">
            {index === marked ? ">" : ""}
          </span>
          {hasNumbers && <span className="menu-number">{index + 1}</span>}
          {selected && (
            <span className="menu-check" aria-hidden="true">
              {selected.includes(index) ? "[x]" : "[ ]"}
            </span>
          )}
          <span className="menu-text">
            <span className="menu-label">
              {option.label}
              {option.isRecommended && <span className="menu-badge">Recommended</span>}
            </span>
            {option.description && <span className="menu-description">{option.description}</span>}
          </span>
        </button>
      ))}
    </div>
  );
}
