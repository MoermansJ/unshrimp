import { expect, test } from "vitest";
import type { MessageExtent } from "./message-extent.ts";
import { MessageScroller } from "./message-scroller.ts";

const READABLE = 660;
const NOTCH = 100;

function layOut(...heights: number[]): MessageExtent[] {
  let start = 0;
  return heights.map((height) => {
    const top = start;
    start += height;
    return { key: document.createElement("article"), top, bottom: start, end: start - READABLE };
  });
}

class Reader {
  position: number;
  private now = 0;
  private readonly scroller = new MessageScroller();
  private readonly messages: MessageExtent[];

  constructor(messages: MessageExtent[], focused = 0, position = 0) {
    this.messages = messages;
    this.position = position;
    this.scroller.focus(messages[focused].key);
  }

  get focused(): number {
    return this.messages.findIndex(({ key }) => key === this.scroller.focused);
  }

  scroll(...deltas: number[]): { focused: number; position: number } {
    for (const delta of deltas) {
      this.now += 20;
      const input = { delta, steps: Math.abs(delta) / NOTCH, now: this.now };
      this.position = this.scroller.scroll(this.messages, this.position, input);
    }
    this.now += 200;
    return { focused: this.focused, position: this.position };
  }

  push(ms: number, delta: number, isCoasting = false): { focused: number; position: number } {
    for (let elapsed = 0; elapsed <= ms; elapsed += 20) {
      this.now += 20;
      const input = { delta, steps: Math.abs(delta) / NOTCH, now: this.now, isCoasting };
      this.position = this.scroller.scroll(this.messages, this.position, input);
    }
    return { focused: this.focused, position: this.position };
  }

  drag(position: number): { focused: number; position: number } {
    this.position = this.scroller.release(this.messages, position);
    return { focused: this.focused, position: this.position };
  }

  follow(): void {
    this.scroller.markRead();
  }

  wait(ms: number): void {
    this.now += ms;
  }
}

const short = layOut(...Array.from({ length: 30 }, () => 200));
const furthest = 30 * 200 - READABLE;
const withLong = layOut(200, 4400, 200, 200, 200, 200, 200, 200, 200);
const [, long, third] = withLong;

test("scrolling down moves the focus while visible messages stay in place (BR-031, TS-058)", () => {
  const reader = new Reader(short);
  expect(reader.scroll(NOTCH)).toEqual({ focused: 1, position: 0 });
  expect(reader.scroll(NOTCH)).toEqual({ focused: 2, position: 0 });
});

test("a message that is cut off snaps to the top (BR-028, TS-052)", () => {
  expect(new Reader(short, 2).scroll(NOTCH)).toEqual({ focused: 3, position: 600 });
});

test("scrolling up snaps every short message to the top (BR-031, TS-059)", () => {
  const reader = new Reader(short, 2);
  expect(reader.scroll(-NOTCH)).toEqual({ focused: 1, position: 200 });
  expect(reader.scroll(-NOTCH)).toEqual({ focused: 0, position: 0 });
});

test("the last messages get the focus although they cannot reach the top (BR-031, TS-060)", () => {
  const reader = new Reader(short, 27, furthest);
  expect(reader.scroll(NOTCH)).toEqual({ focused: 28, position: furthest });
  expect(reader.scroll(NOTCH)).toEqual({ focused: 29, position: furthest });
  expect(reader.scroll(NOTCH)).toEqual({ focused: 29, position: furthest });
  expect(reader.scroll(-NOTCH)).toEqual({ focused: 28, position: furthest });
});

test("a continuing scroll moves one message for each notch", () => {
  expect(new Reader(short).scroll(NOTCH, NOTCH, NOTCH, NOTCH)).toEqual({ focused: 4, position: 600 });
});

test("a small touchpad movement moves one message, and further ones follow the distance", () => {
  expect(new Reader(short).scroll(3, 5, 8, 5).focused).toBe(1);
  expect(new Reader(short).scroll(3, ...Array.from({ length: 8 }, () => 25)).focused).toBe(3);
});

test("a long message scrolls freely, stays put and stops at its last line (BR-028, TS-053)", () => {
  const reader = new Reader(withLong, 1, long.top);
  expect(reader.scroll(NOTCH, NOTCH, 35)).toEqual({ focused: 1, position: long.top + 235 });
  expect(reader.scroll(10_000, 10_000)).toEqual({ focused: 1, position: long.end });
});

test("leaving a long message takes a moment of gentle scrolling in place (BR-029, TS-054)", () => {
  const reader = new Reader(withLong, 1, long.top);
  reader.scroll(10_000);
  expect(reader.push(200, 3)).toEqual({ focused: 1, position: long.end });
  reader.wait(2000);
  expect(reader.push(380, 3)).toEqual({ focused: 1, position: long.end });
  expect(reader.push(20, 3)).toEqual({ focused: 2, position: third.top });
  expect(reader.push(300, 3)).toEqual({ focused: 2, position: third.top });
});

test("the top of a long message holds in the same way (BR-029, TS-054)", () => {
  const reader = new Reader(withLong, 1, long.top);
  reader.scroll(500);
  expect(reader.scroll(-10_000)).toEqual({ focused: 1, position: long.top });
  expect(reader.push(380, -3)).toEqual({ focused: 1, position: long.top });
  expect(reader.push(20, -3)).toEqual({ focused: 0, position: 0 });
});

test("two separate notches half a second apart leave a long message (BR-029)", () => {
  const reader = new Reader(withLong, 1, long.top);
  reader.scroll(10_000);
  expect(reader.scroll(NOTCH).position).toBe(long.end);
  reader.wait(300);
  expect(reader.scroll(NOTCH)).toEqual({ focused: 2, position: third.top });
});

test("a hard scroll does not leave sooner than a gentle one (BR-029)", () => {
  const reader = new Reader(withLong, 1, long.top);
  reader.scroll(10_000);
  expect(reader.push(380, 500)).toEqual({ focused: 1, position: long.end });
});

test("the part where a swipe slows down by itself does not count (BR-029)", () => {
  const reader = new Reader(withLong, 1, long.top);
  reader.scroll(10_000);
  expect(reader.push(1500, 20, true)).toEqual({ focused: 1, position: long.end });
  expect(reader.push(300, 3)).toEqual({ focused: 1, position: long.end });
  expect(reader.push(100, 3)).toEqual({ focused: 2, position: third.top });
});

test("scrolling the other way starts the time again (BR-029)", () => {
  const reader = new Reader(withLong, 1, long.top);
  reader.scroll(10_000);
  reader.push(300, 3);
  reader.scroll(-NOTCH);
  reader.scroll(NOTCH);
  expect(reader.push(300, 3)).toEqual({ focused: 1, position: long.end });
});

test("scrolling up to a long message starts at its end and moves up through it (BR-028, TS-063)", () => {
  const reader = new Reader(withLong, 2, third.top);
  expect(reader.scroll(-NOTCH, -NOTCH)).toEqual({ focused: 1, position: long.end });
  expect(reader.scroll(-NOTCH)).toEqual({ focused: 1, position: long.end - NOTCH });
  expect(reader.scroll(-10_000)).toEqual({ focused: 1, position: long.top });
});

test("turning back from a long message is not held (BR-029, TS-055)", () => {
  const fromBelow = new Reader(withLong, 2, third.top);
  fromBelow.scroll(-NOTCH);
  expect(fromBelow.scroll(NOTCH)).toEqual({ focused: 2, position: third.top });
  const fromAbove = new Reader(withLong);
  expect(fromAbove.scroll(NOTCH)).toEqual({ focused: 1, position: long.top });
  expect(fromAbove.scroll(-NOTCH)).toEqual({ focused: 0, position: 0 });
});

test("the end of a long last message stays in view (BR-028)", () => {
  const messages = layOut(200, 4400);
  const reader = new Reader(messages, 1, 200);
  reader.scroll(10_000);
  expect(reader.scroll(NOTCH)).toEqual({ focused: 1, position: messages[1].end });
  expect(reader.push(600, 3)).toEqual({ focused: 1, position: messages[1].end });
});

test("the end holds after the list has followed the message there (BR-029)", () => {
  const reader = new Reader(withLong, 1, long.end);
  reader.follow();
  expect(reader.scroll(NOTCH)).toEqual({ focused: 1, position: long.end });
});

test("a continuing scroll stops at a long message", () => {
  expect(new Reader(withLong).scroll(NOTCH, NOTCH, NOTCH)).toEqual({ focused: 1, position: long.top });
});

test("the scrollbar passes the edge and the nearest message gets the focus (BR-029, TS-056)", () => {
  const reader = new Reader(withLong, 1, long.top);
  reader.scroll(500);
  expect(reader.drag(withLong[4].top + 20)).toEqual({ focused: 4, position: withLong[4].top });
});

test("the scrollbar can be let go inside a long message, whose edges then hold (BR-029)", () => {
  const reader = new Reader(withLong);
  expect(reader.drag(1234)).toEqual({ focused: 1, position: 1234 });
  expect(reader.scroll(10_000).position).toBe(long.end);
  expect(reader.scroll(NOTCH).position).toBe(long.end);
});

test("a focus that is out of view continues from what is visible", () => {
  expect(new Reader(short, 0, 2000).scroll(NOTCH)).toEqual({ focused: 11, position: 2000 });
});

test("the focus also moves when everything fits (BR-031)", () => {
  expect(new Reader(layOut(200, 200)).scroll(NOTCH)).toEqual({ focused: 1, position: 0 });
});
