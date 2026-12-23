import type { KeyboardEvent } from "react";
import type { PromptInputProps } from "./prompt-input-props.ts";

export function PromptInput(props: PromptInputProps) {
  const { value, isReplying = false, inputRef, controls, problem, onChange, onSubmit, onTakeBack } = props;
  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>): void {
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (event.key === "ArrowUp" && value === "") {
      event.preventDefault();
      onTakeBack();
      return;
    }
    if (event.key !== "Enter" || event.shiftKey || event.ctrlKey) {
      return;
    }
    event.preventDefault();
    const text = value.trim();
    if (text.length > 0) {
      onSubmit(text);
    }
  }

  return (
    <div className="message-box">
      {isReplying && <span className="message-label">Reply to the question below</span>}
      <div className="message-row">
        <span className="prompt-mark" aria-hidden="true">
          ›
        </span>
        <textarea
          ref={inputRef}
          aria-label={isReplying ? "Reply to the question below" : "Message"}
          placeholder={isReplying ? "Pick an option, or type your own answer" : undefined}
          className="message-input"
          rows={1}
          autoFocus
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={handleKeyDown}
        />
      </div>
      <div className="message-footer">
        <div className="message-controls">{controls}</div>
        <div className="message-hint">enter {value.startsWith("!") ? "run" : "send"} · shift+enter newline</div>
      </div>
      {problem && (
        <div className="message-problem" role="alert">
          {problem}
        </div>
      )}
    </div>
  );
}
