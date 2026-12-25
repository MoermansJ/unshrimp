import { expect, test } from "vitest";
import { describeLastUsed } from "./describe-last-used.ts";

test("says when a session was last used (TS-001)", () => {
  const now = Date.UTC(2026, 11, 23, 12);
  const hour = 3_600_000;
  expect(describeLastUsed(now + 5, now)).toBe("Last used just now");
  expect(describeLastUsed(now - hour / 2, now)).toBe("Last used 30 minutes ago");
  expect(describeLastUsed(now - hour, now)).toBe("Last used 1 hour ago");
  expect(describeLastUsed(now - 24 * hour, now)).toBe("Last used yesterday");
  expect(describeLastUsed(now - 72 * hour, now)).toBe("Last used 3 days ago");
  expect(describeLastUsed(now - 240 * hour, now)).toBe("Last used on 13 December 2026");
});
