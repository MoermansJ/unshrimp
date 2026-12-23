const ARROW_PX = 40;
const PAGE_SHARE = 0.9;

export function keyScrollDistance(event: KeyboardEvent, pageHeight: number): number {
  if (event.ctrlKey || event.altKey || event.metaKey) {
    return 0;
  }
  switch (event.key) {
    case "ArrowDown":
      return ARROW_PX;
    case "ArrowUp":
      return -ARROW_PX;
    case "PageDown":
      return pageHeight * PAGE_SHARE;
    case "PageUp":
      return -pageHeight * PAGE_SHARE;
    case " ":
      return pageHeight * (event.shiftKey ? -PAGE_SHARE : PAGE_SHARE);
    default:
      return 0;
  }
}
