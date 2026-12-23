import type { MenuOption } from "./menu-option.ts";

export interface MenuProps {
  label: string;
  options: MenuOption[];
  marked: number | undefined;
  selected?: number[];
  hasNumbers?: boolean;
  onChoose: (index: number) => void;
}
