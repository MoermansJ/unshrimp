import type { ReactNode, Ref } from "react";

export interface PromptInputProps {
  value: string;
  inputRef?: Ref<HTMLTextAreaElement>;
  controls?: ReactNode;
  onChange: (text: string) => void;
  onSubmit: (text: string) => void;
  onTakeBack: () => void;
}
