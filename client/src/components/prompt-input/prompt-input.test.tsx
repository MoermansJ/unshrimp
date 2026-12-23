import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import type { PromptInputProps } from "./prompt-input-props.ts";
import { PromptInput } from "./prompt-input.tsx";

afterEach(cleanup);

function StatefulInput({ onSubmit, onTakeBack }: Pick<PromptInputProps, "onSubmit" | "onTakeBack">) {
  const [value, setValue] = useState("");
  return <PromptInput value={value} onChange={setValue} onSubmit={onSubmit} onTakeBack={onTakeBack} />;
}

function renderInput() {
  const onSubmit = vi.fn();
  const onTakeBack = vi.fn();
  render(<StatefulInput onSubmit={onSubmit} onTakeBack={onTakeBack} />);
  return { onSubmit, onTakeBack, input: screen.getByLabelText<HTMLTextAreaElement>("Message") };
}

test("sends on Enter", () => {
  const { onSubmit, input } = renderInput();

  fireEvent.change(input, { target: { value: "hello" } });
  fireEvent.keyDown(input, { key: "Enter" });

  expect(onSubmit).toHaveBeenCalledExactlyOnceWith("hello");
});

test("leaves Shift+Enter to the browser and sends both lines on Enter (TS-049)", () => {
  const { onSubmit, input } = renderInput();

  fireEvent.change(input, { target: { value: "first line" } });
  const notPrevented = fireEvent.keyDown(input, { key: "Enter", shiftKey: true });
  expect(notPrevented).toBe(true);
  expect(onSubmit).not.toHaveBeenCalled();

  fireEvent.change(input, { target: { value: "first line\nsecond line" } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(onSubmit).toHaveBeenCalledExactlyOnceWith("first line\nsecond line");
});

test("sends nothing when the input is empty or only spaces", () => {
  const { onSubmit, input } = renderInput();

  fireEvent.keyDown(input, { key: "Enter" });
  fireEvent.change(input, { target: { value: "   " } });
  fireEvent.keyDown(input, { key: "Enter" });

  expect(onSubmit).not.toHaveBeenCalled();
});

test("arrow up takes queued input back, but only from an empty input (TS-034)", () => {
  const { onTakeBack, input } = renderInput();

  fireEvent.change(input, { target: { value: "half" } });
  fireEvent.keyDown(input, { key: "ArrowUp" });
  expect(onTakeBack).not.toHaveBeenCalled();

  fireEvent.change(input, { target: { value: "" } });
  fireEvent.keyDown(input, { key: "ArrowUp" });
  expect(onTakeBack).toHaveBeenCalledOnce();
});
