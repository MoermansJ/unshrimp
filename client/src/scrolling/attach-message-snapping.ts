import { FocusMark } from "./focus-mark.ts";
import { GrowthFollower, isBeingWritten } from "./growth-follower.ts";
import { keyScrollDistance } from "./key-scroll-distance.ts";
import { measureMessages } from "./measure-messages.ts";
import { MessageScroller } from "./message-scroller.ts";
import type { MessageSnapping } from "./message-snapping.ts";
import { ScrollAnimation } from "./scroll-animation.ts";
import type { ScrollInput } from "./scroll-input.ts";
import { scrollsInside } from "./scrolls-inside.ts";
import { SwipeCoast } from "./swipe-coast.ts";
import { isWheelNotch, wheelSteps } from "./wheel-steps.ts";

const LINE_PX = 22;
const STEP_PX = 100;
const FLING_MS = 200;
const INSIDE_PAUSE_MS = 150;
const SNAP_MS = 250;
const FREE_SCROLL_MS = 120;

export function attachMessageSnapping(
  list: HTMLElement,
  onFollowingChange: (isFollowing: boolean) => void,
): MessageSnapping {
  const scroller = new MessageScroller();
  const mark = new FocusMark(list);
  const animation = new ScrollAnimation(list, () => mark.rememberPlace());
  const swipe = new SwipeCoast();
  const follower = new GrowthFollower();
  const known = new WeakSet<Element>();
  const listeners = new AbortController();
  const { signal } = listeners;
  let newest = list.firstElementChild ?? undefined;
  let lastInsideAt = Number.NEGATIVE_INFINITY;
  let isDraggingScrollbar = false;
  let lastScrollTop = list.scrollTop;
  let touch: { y: number; at: number; speed: number; hasMoved: boolean } | undefined;

  const moveTo = (position: number, durationMs: number) => {
    animation.scrollTo(position, durationMs);
    mark.show(scroller.focused);
    onFollowingChange(follower.isFollowing(scroller.focused));
  };
  const moveByUser = (position: number, durationMs: number) => {
    follower.moved(measureMessages(list), scroller.focused, position);
    moveTo(position, durationMs);
  };
  const followGrowth = (durationMs: number) => {
    const goal = animation.goal;
    const position = follower.nextPosition(measureMessages(list), scroller.focused, goal);
    if (position > goal) {
      scroller.markRead();
      moveTo(position, durationMs);
    }
    onFollowingChange(follower.isFollowing(scroller.focused));
  };
  const scrollBy = (delta: number, steps: number, { startsNew, isCoasting }: Partial<ScrollInput> = {}) => {
    const before = scroller.focused;
    const input = { delta, steps, now: performance.now(), startsNew, isCoasting };
    const position = scroller.scroll(measureMessages(list), animation.goal, input);
    moveByUser(position, scroller.focused === before ? FREE_SCROLL_MS : SNAP_MS);
  };
  const focusEdge = (message: Element | null, position: number, durationMs: number) => {
    scroller.focus(message ?? undefined);
    moveByUser(position, durationMs);
  };
  const jumpToNewest = () => {
    const [first] = measureMessages(list);
    const isLongAndGrowing = first !== undefined && isBeingWritten(first.key) && first.end > first.top;
    focusEdge(list.firstElementChild, isLongAndGrowing ? first.end : 0, SNAP_MS);
    if (isLongAndGrowing) {
      scroller.markRead();
    }
  };

  const onWheel = (event: WheelEvent) => {
    if (event.ctrlKey || event.deltaY === 0 || Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
      return;
    }
    const now = performance.now();
    if (now - lastInsideAt < INSIDE_PAUSE_MS || scrollsInside(event.target, list, event.deltaY)) {
      lastInsideAt = now;
      return;
    }
    event.preventDefault();
    const delta = event.deltaY * [1, LINE_PX, list.clientHeight][event.deltaMode];
    const isCoasting = !isWheelNotch(event) && swipe.add(delta, now);
    scrollBy(delta, wheelSteps(event, delta), { isCoasting });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.target !== list) {
      return;
    }
    const distance = keyScrollDistance(event, list.clientHeight);
    if (event.key === "Home") {
      focusEdge(list.firstElementChild, 0, SNAP_MS);
    } else if (event.key === "End") {
      focusEdge(list.lastElementChild, list.scrollHeight - list.clientHeight, SNAP_MS);
    } else if (distance !== 0) {
      scrollBy(distance, Math.abs(distance) / STEP_PX, { startsNew: !event.repeat });
    } else {
      return;
    }
    event.preventDefault();
  };

  const onTouchStart = (event: TouchEvent) => {
    const { target } = event;
    const isOwnScroll = !scrollsInside(target, list, 1) && !scrollsInside(target, list, -1);
    touch =
      isOwnScroll && event.touches.length === 1
        ? { y: event.touches[0].clientY, at: event.timeStamp, speed: 0, hasMoved: false }
        : undefined;
  };
  const onTouchMove = (event: TouchEvent) => {
    if (touch === undefined) {
      return;
    }
    const y = event.touches[0].clientY;
    const delta = touch.y - y;
    if (delta === 0) {
      return;
    }
    scrollBy(delta, Math.abs(delta) / STEP_PX, { startsNew: !touch.hasMoved });
    touch = { y, at: event.timeStamp, speed: delta / Math.max(1, event.timeStamp - touch.at), hasMoved: true };
  };
  const onTouchEnd = (event: TouchEvent) => {
    if (touch?.hasMoved && event.timeStamp - touch.at < INSIDE_PAUSE_MS) {
      scrollBy(touch.speed * FLING_MS, 0, { startsNew: false });
    }
    touch = undefined;
  };

  const onPointerDown = (event: PointerEvent) => {
    if (event.target === list && event.clientX > list.getBoundingClientRect().left + list.clientWidth) {
      animation.stop();
      isDraggingScrollbar = true;
    }
  };
  const onScrollEnd = () => {
    if (isDraggingScrollbar) {
      isDraggingScrollbar = false;
      moveByUser(scroller.release(measureMessages(list), list.scrollTop), SNAP_MS);
    }
  };

  const onScroll = () => {
    if (isDraggingScrollbar && list.scrollTop < lastScrollTop) {
      follower.leave();
    }
    lastScrollTop = list.scrollTop;
    mark.rememberPlace();
  };

  const sizes = new ResizeObserver(() => {
    mark.keepInPlace();
    followGrowth(FREE_SCROLL_MS);
  });
  const onMessagesChanged = () => {
    sizes.disconnect();
    for (const message of list.children) {
      sizes.observe(message);
    }
    const isAtTop = list.scrollTop <= 1;
    const isAtNewest = scroller.focused === newest && (isAtTop || follower.follows(newest));
    newest = list.firstElementChild ?? undefined;
    if (isAtNewest) {
      if (!isAtTop && scroller.focused?.isConnected) {
        mark.keepInPlace();
      }
      if (scroller.focused !== newest) {
        scroller.focus(newest);
        if (newest !== undefined && !known.has(newest)) {
          follower.start(newest);
        }
        moveTo(0, SNAP_MS);
      }
    } else if (scroller.focused === undefined || !scroller.focused.isConnected) {
      scroller.focus(scroller.messageAt(measureMessages(list), list.scrollTop));
      mark.show(scroller.focused);
    } else {
      mark.keepInPlace();
    }
    for (const message of list.children) {
      known.add(message);
    }
    followGrowth(SNAP_MS);
  };
  const changes = new MutationObserver(onMessagesChanged);
  changes.observe(list, { childList: true });
  const statuses = new MutationObserver(() => followGrowth(FREE_SCROLL_MS));
  statuses.observe(list, { subtree: true, attributeFilter: ["aria-busy"] });
  onMessagesChanged();

  list.addEventListener("wheel", onWheel, { passive: false, signal });
  list.addEventListener("keydown", onKeyDown, { signal });
  list.addEventListener("touchstart", onTouchStart, { passive: true, signal });
  list.addEventListener("touchmove", onTouchMove, { passive: true, signal });
  list.addEventListener("touchend", onTouchEnd, { signal });
  list.addEventListener("touchcancel", onTouchEnd, { signal });
  list.addEventListener("pointerdown", onPointerDown, { signal });
  list.addEventListener("scroll", onScroll, { signal });
  list.addEventListener("scrollend", onScrollEnd, { signal });

  return {
    jumpToNewest,
    detach: () => {
      listeners.abort();
      changes.disconnect();
      statuses.disconnect();
      sizes.disconnect();
      animation.stop();
    },
  };
}
