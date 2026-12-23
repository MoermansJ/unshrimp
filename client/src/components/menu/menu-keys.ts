export interface MenuKeys {
  isActive: boolean;
  count: number;
  marked: number;
  hasNumbers?: boolean;
  onlyFromInput?: boolean;
  onMark: (index: number) => void;
  onEnter: () => void;
  onNumber?: (index: number) => void;
  onSpace?: () => void;
  onEscape?: () => void;
}
