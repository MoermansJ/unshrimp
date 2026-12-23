import { useState, type KeyboardEvent } from "react";
import type { PromptInputProps } from "./prompt-input-props.ts";

export function PromptInput({ onSubmit }: PromptInputProps) {
  const [value, setValue] = useState("");

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>): void {
    if (event.key !== "Enter" || event.shiftKey || event.ctrlKey || event.nativeEvent.isComposing) {
      return;
    }
    event.preventDefault();
    const text = value.trim();
    if (text.length === 0) {
      return;
    }
    onSubmit(text);
    setValue("");
  }

  return (
    <div className="message-box">
      <label className="message-label" htmlFor="message">
        Message
      </label>
      <div className="message-row">
        <span className="prompt-mark" aria-hidden="true">
          ›
        </span>
        <textarea
          id="message"
          className="message-input"
          rows={1}
          autoFocus
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={handleKeyDown}
        />
      </div>
      <div className="message-hint">enter send · shift+enter newline</div>
    </div>
  );
}
