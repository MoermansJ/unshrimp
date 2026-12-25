import type { MenuOption } from "../menu/menu-option.ts";

export interface PickerProps {
  name: string;
  value: string;
  options: MenuOption[];
  current: number;
  disabledReason?: string;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onChoose: (index: number) => void;
}
