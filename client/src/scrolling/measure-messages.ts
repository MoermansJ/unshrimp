import type { MessageExtent } from "./message-extent.ts";

export function measureMessages(list: HTMLElement): MessageExtent[] {
  const readableHeight = list.clientHeight - (Number.parseFloat(getComputedStyle(list).paddingBottom) || 0);
  const offset = list.scrollTop - list.getBoundingClientRect().top;

  return Array.from(list.children, (key) => {
    const { top, bottom } = key.getBoundingClientRect();
    return { key, top: top + offset, bottom: bottom + offset, end: bottom + offset - readableHeight };
  });
}
