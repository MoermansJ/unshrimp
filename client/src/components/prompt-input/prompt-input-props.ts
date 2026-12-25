import type { ReactNode, Ref } from "react";

export interface PromptInputProps {
  value: string;
  isReplying?: boolean;
  inputRef?: Ref<HTMLTextAreaElement>;
  controls?: ReactNode;
  problem?: string;
  onChange: (text: string) => void;
  onSubmit: (text: string) => void;
  onTakeBack: () => void;
}
