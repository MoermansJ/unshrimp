import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { PromptInput } from "./prompt-input.tsx";

afterEach(cleanup);

function renderInput() {
  const onSubmit = vi.fn();
  render(<PromptInput onSubmit={onSubmit} />);
  return { onSubmit, input: screen.getByLabelText<HTMLTextAreaElement>("Message") };
}

test("sends on Enter and clears the input", () => {
  const { onSubmit, input } = renderInput();

  fireEvent.change(input, { target: { value: "hello" } });
  fireEvent.keyDown(input, { key: "Enter" });

  expect(onSubmit).toHaveBeenCalledExactlyOnceWith("hello");
  expect(input.value).toBe("");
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
