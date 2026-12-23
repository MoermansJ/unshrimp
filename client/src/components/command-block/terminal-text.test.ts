import { expect, test } from "vitest";
import { terminalText } from "./terminal-text.ts";

test("leaves out colors and other codes meant for a terminal", () => {
  expect(terminalText("\u001b[32m✓\u001b[0m passed\u001b]0;title\u0007\r\n")).toBe("✓ passed");
});

test("a line that is written over again shows only its last text", () => {
  expect(terminalText("start\n10%\r50%\r100%\ndone\r")).toBe("start\n100%\ndone");
});
