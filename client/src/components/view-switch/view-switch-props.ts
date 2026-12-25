import type { View } from "./view.ts";

export interface ViewSwitchProps {
  view: View;
  onChoose: (view: View) => void;
}
