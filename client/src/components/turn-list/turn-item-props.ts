import type { StepContent } from "../../domain/stage/step/step-content.ts";
import type { Turn } from "../../domain/stage/turn.ts";

export interface TurnItemProps {
  turn: Turn;
  number: number;
  isOpen: boolean;
  contents: Record<string, StepContent>;
  onToggle: () => void;
  onOpenStep: (stepId: string) => void;
}
