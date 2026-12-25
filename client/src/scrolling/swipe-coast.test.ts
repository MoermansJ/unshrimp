import { expect, test } from "vitest";
import { SwipeCoast } from "./swipe-coast.ts";

function feed(coast: SwipeCoast, start: number, frameMs: number, deltas: number[]): boolean[] {
  return deltas.map((delta, index) => coast.add(delta, start + index * frameMs));
}

function fade(from: number, frameMs: number, slowdownMs: number): number[] {
  return Array.from({ length: Math.round(1500 / frameMs) }, (_, index) =>
    Math.max(1, Math.round(from * Math.exp((-index * frameMs) / slowdownMs))),
  );
}

const steady = Array.from({ length: 60 }, (_, index) => [6, 7, 5, 6, 8][index % 5]);

test("a finger that keeps moving is not coasting (BR-029)", () => {
  expect(feed(new SwipeCoast(), 0, 16, steady)).not.toContain(true);
  expect(feed(new SwipeCoast(), 0, 8, steady)).not.toContain(true);
});

test.each([
  [8, 200],
  [8, 500],
  [16, 200],
  [16, 325],
  [16, 500],
  [25, 500],
])("a swipe that slows down by itself is coasting until it ends (%i ms frames, %i ms slowdown)", (frameMs, slowdownMs) => {
  const coasting = feed(new SwipeCoast(), 0, frameMs, fade(60, frameMs, slowdownMs));
  expect(coasting.slice(Math.ceil(350 / frameMs))).not.toContain(false);
});

test("a dropped frame does not look like a new push (BR-029)", () => {
  const coast = new SwipeCoast();
  const deltas = fade(60, 16, 325).map((delta, index) => (index === 30 ? delta * 2 : delta));
  const coasting = deltas.flatMap((delta, index) => (index === 29 ? [] : [coast.add(delta, index * 16)]));
  expect(coasting.slice(22)).not.toContain(false);
});

test("a new swipe ends the coasting, also without a pause (BR-029)", () => {
  const coast = new SwipeCoast();
  feed(coast, 0, 16, fade(60, 16, 325).slice(0, 50));
  expect(coast.add(4, 800)).toBe(true);
  expect(feed(coast, 816, 16, [10, 20, 30, 30, 30]).at(-1)).toBe(false);
});

test("scrolling the other way ends the coasting (BR-029)", () => {
  const coast = new SwipeCoast();
  feed(coast, 0, 16, fade(60, 16, 325).slice(0, 50));
  expect(coast.add(-5, 816)).toBe(false);
});
