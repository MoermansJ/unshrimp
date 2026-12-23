import type { MessageExtent } from "./message-extent.ts";
import type { ScrollInput } from "./scroll-input.ts";

const SCROLL_PAUSE_MS = 150;
const HOLD_MS = 400;
const HOLD_RESTART_MS = 1000;
const TOLERANCE_PX = 1;

export class MessageScroller {
  private focusedKey: Element | undefined;
  private readKey: Element | undefined;
  private direction = 0;
  private lastScrollAt = Number.NEGATIVE_INFINITY;
  private travelled = 0;
  private isStopped = false;
  private hold: { pushedMs: number; lastAt: number } | undefined;

  get focused(): Element | undefined {
    return this.focusedKey;
  }

  focus(key: Element | undefined): void {
    this.focusedKey = key;
    this.readKey = undefined;
    this.hold = undefined;
  }

  markRead(): void {
    this.readKey = this.focusedKey;
  }

  messageAt(messages: MessageExtent[], position: number): Element | undefined {
    return messages[indexAt(messages, position)]?.key;
  }

  scroll(messages: MessageExtent[], position: number, { delta, steps, now, startsNew, isCoasting }: ScrollInput): number {
    const direction = Math.sign(delta);
    const index = this.currentIndex(messages, position);
    const message = messages[index];
    if (message === undefined || direction === 0) {
      return position;
    }
    if (this.focusedKey !== message.key) {
      this.focus(message.key);
    }

    const isNew = startsNew ?? (now - this.lastScrollAt >= SCROLL_PAUSE_MS || direction !== this.direction);
    this.lastScrollAt = now;
    this.direction = direction;
    this.travelled = isNew ? 1 : this.travelled + steps;
    this.isStopped &&= !isNew;

    if (this.isStopped) {
      return position;
    }
    if (isLong(message) && canMoveInside(message, position, direction)) {
      this.readKey = message.key;
      this.hold = undefined;
      return clamp(position + delta, message.top, message.end);
    }
    if (this.readKey !== undefined && index + direction in messages) {
      if (!this.pushThrough(now, isCoasting ?? false)) {
        return position;
      }
      this.isStopped = true;
      return this.step(messages, index, position, direction);
    }
    if (this.travelled < 1) {
      return position;
    }
    this.travelled = 0;
    return this.step(messages, index, position, direction);
  }

  release(messages: MessageExtent[], position: number): number {
    const furthest = furthestPosition(messages);
    const current = messages[indexAt(messages, position)];
    if (current === undefined) {
      return position;
    }
    if (isLong(current) && position <= (current.end + current.bottom) / 2) {
      const goal = Math.min(position, current.end);
      this.focus(current.key);
      this.readKey = goal > current.top + TOLERANCE_PX ? current.key : undefined;
      return goal;
    }
    const nearest = messages.reduce((best, other) =>
      Math.abs(Math.min(other.top, furthest) - position) < Math.abs(Math.min(best.top, furthest) - position)
        ? other
        : best,
    );
    this.focus(nearest.key);
    return Math.min(nearest.top, furthest);
  }

  private pushThrough(now: number, isCoasting: boolean): boolean {
    if (this.hold === undefined || now - this.hold.lastAt >= HOLD_RESTART_MS) {
      this.hold = { pushedMs: 0, lastAt: now };
    }
    this.hold.pushedMs += isCoasting ? 0 : now - this.hold.lastAt;
    this.hold.lastAt = now;
    return this.hold.pushedMs >= HOLD_MS;
  }

  private step(messages: MessageExtent[], index: number, position: number, direction: number): number {
    const furthest = furthestPosition(messages);
    const next = messages[index + direction];
    if (next === undefined) {
      return direction > 0 ? furthest : 0;
    }
    this.focus(next.key);
    this.isStopped ||= isLong(next);
    if (direction > 0) {
      return isVisible(next, position) ? position : Math.min(next.top, furthest);
    }
    return isLong(next) ? next.end : Math.min(next.top, furthest);
  }

  private currentIndex(messages: MessageExtent[], position: number): number {
    const index = messages.findIndex(({ key }) => key === this.focusedKey);
    return index >= 0 && isInView(messages[index], position) ? index : indexAt(messages, position);
  }
}

function indexAt(messages: MessageExtent[], position: number): number {
  return Math.max(
    0,
    messages.findLastIndex(({ top }) => top <= position + TOLERANCE_PX),
  );
}

function furthestPosition(messages: MessageExtent[]): number {
  return Math.max(0, messages[messages.length - 1]?.end ?? 0);
}

function isLong({ top, end }: MessageExtent): boolean {
  return end > top + TOLERANCE_PX;
}

function isVisible({ top, end }: MessageExtent, position: number): boolean {
  return position >= end - TOLERANCE_PX && position <= top + TOLERANCE_PX;
}

function isInView({ top, bottom, end }: MessageExtent, position: number): boolean {
  return bottom >= position && top <= position + bottom - end;
}

function canMoveInside({ top, end }: MessageExtent, position: number, direction: number): boolean {
  return direction > 0 ? position < end - TOLERANCE_PX : position > top + TOLERANCE_PX;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
