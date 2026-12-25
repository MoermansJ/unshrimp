import { expect, test } from "vitest";
import { GrowthFollower } from "./growth-follower.ts";
import type { MessageExtent } from "./message-extent.ts";

function reply(isBusy: boolean): Element {
  const element = document.createElement("article");
  element.setAttribute("aria-busy", String(isBusy));
  return element;
}

function growTo(key: Element, end: number): MessageExtent[] {
  return [{ key, top: 0, bottom: end + 660, end }];
}

test("the list moves only once the reply passes the bottom (BR-033, TS-071)", () => {
  const follower = new GrowthFollower();
  const message = reply(true);
  expect(follower.nextPosition(growTo(message, -300), message, 0)).toBe(0);
  expect(follower.nextPosition(growTo(message, 22), message, 0)).toBe(22);
  expect(follower.nextPosition(growTo(message, 44), message, 22)).toBe(44);
  expect(follower.isFollowing(message)).toBe(true);
});

test("the last lines are followed when they complete the reply (BR-033, TS-071)", () => {
  const follower = new GrowthFollower();
  const message = reply(true);
  follower.nextPosition(growTo(message, 22), message, 0);
  message.setAttribute("aria-busy", "false");
  expect(follower.nextPosition(growTo(message, 66), message, 22)).toBe(66);
  expect(follower.nextPosition(growTo(message, 99), message, 66)).toBe(66);
  expect(follower.isFollowing(message)).toBe(false);
});

test("scrolling away stops the following until the end is reached again (BR-033, TS-072)", () => {
  const follower = new GrowthFollower();
  const message = reply(true);
  follower.moved(growTo(message, 500), message, 200);
  expect(follower.nextPosition(growTo(message, 600), message, 200)).toBe(200);
  follower.moved(growTo(message, 600), message, 600);
  expect(follower.nextPosition(growTo(message, 622), message, 600)).toBe(622);
});

test("dragging the scrollbar up stops the following (BR-033)", () => {
  const follower = new GrowthFollower();
  const message = reply(true);
  follower.leave();
  expect(follower.nextPosition(growTo(message, 600), message, 200)).toBe(200);
});

test("a card does not change whether the reply is followed afterwards (BR-031, TS-073)", () => {
  const follower = new GrowthFollower();
  const message = reply(true);
  const card = document.createElement("section");
  follower.start(card);
  follower.moved(growTo(card, 100), card, 0);
  expect(follower.nextPosition(growTo(message, 300), message, 0)).toBe(300);
  follower.leave();
  follower.start(card);
  expect(follower.nextPosition(growTo(message, 400), message, 0)).toBe(0);
});

test("a new reply is followed, a message without the focus is not (BR-033)", () => {
  const follower = new GrowthFollower();
  const message = reply(true);
  follower.leave();
  follower.start(message);
  expect(follower.nextPosition(growTo(message, 300), message, 0)).toBe(300);
  expect(follower.nextPosition(growTo(message, 400), reply(false), 300)).toBe(300);
});
