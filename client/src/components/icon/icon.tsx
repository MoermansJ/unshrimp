import type { IconProps } from "./icon-props.ts";

export function Icon({ name }: IconProps) {
  return (
    <svg className="icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d={name} />
    </svg>
  );
}
