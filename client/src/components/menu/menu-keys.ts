import type { MenuKeyScope } from "./menu-key-scope.ts";

export interface MenuKeys {
  isActive: boolean;
  count: number;
  marked: number;
  hasNumbers?: boolean;
  scope: MenuKeyScope;
  onMark: (index: number) => void;
  onEnter: () => void;
  onNumber?: (index: number) => void;
  onSpace?: () => void;
  onEscape?: () => void;
}
