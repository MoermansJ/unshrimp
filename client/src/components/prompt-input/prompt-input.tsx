import { useState, type KeyboardEvent } from "react";

interface PromptInputProps {
  onSubmit: (text: string) => void;
}

export function PromptInput({ onSubmit }: PromptInputProps) {
  const [value, setValue] = useState("");

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key !== "Enter") {
      return;
    }
    const text = value.trim();
    if (text.length === 0) {
      return;
    }
    onSubmit(text);
    setValue("");
  }

  return (
    <input
      className="prompt-input"
      type="text"
      placeholder="Type a prompt and press Enter..."
      autoFocus
      value={value}
      onChange={(event) => setValue(event.target.value)}
      onKeyDown={handleKeyDown}
    />
  );
}
