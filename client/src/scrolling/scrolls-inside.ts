export function scrollsInside(target: EventTarget | null, list: HTMLElement, delta: number): boolean {
  let element = target instanceof Element ? target : null;
  while (element !== null && element !== list) {
    const hidden = element.scrollHeight - element.clientHeight;
    const canMove = delta > 0 ? element.scrollTop < hidden - 1 : element.scrollTop > 0;
    if (hidden > 1 && canMove && /auto|scroll/.test(getComputedStyle(element).overflowY)) {
      return true;
    }
    element = element.parentElement;
  }
  return false;
}
