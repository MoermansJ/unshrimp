const ARRIVED_PX = 0.5;

export class ScrollAnimation {
  private readonly list: HTMLElement;
  private readonly onMove: () => void;
  private frame: number | undefined;
  private anchor: Element | undefined;
  private offset = 0;

  constructor(list: HTMLElement, onMove: () => void) {
    this.list = list;
    this.onMove = onMove;
  }

  get goal(): number {
    return this.frame === undefined || this.anchor === undefined
      ? this.list.scrollTop
      : this.topOf(this.anchor) + this.offset;
  }

  scrollTo(position: number, durationMs: number): void {
    if (Math.abs(position - this.goal) <= ARRIVED_PX) {
      return;
    }
    this.stop();
    const anchor = Array.from(this.list.children).findLast((message) => this.topOf(message) <= position + 1);
    if (anchor === undefined || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      this.moveTo(position);
      return;
    }
    this.anchor = anchor;
    this.offset = position - this.topOf(anchor);
    const distance = this.list.scrollTop - position;
    const startedAt = performance.now();
    const move = (now: number) => {
      if (!anchor.isConnected) {
        this.frame = undefined;
        return;
      }
      const goal = this.goal;
      const left = 1 - Math.min(1, Math.max(0, (now - startedAt) / durationMs));
      this.frame = left > 0 ? requestAnimationFrame(move) : undefined;
      this.moveTo(goal + distance * left ** 3);
    };
    this.frame = requestAnimationFrame(move);
  }

  stop(): void {
    if (this.frame !== undefined) {
      cancelAnimationFrame(this.frame);
      this.frame = undefined;
    }
  }

  private moveTo(position: number): void {
    this.list.scrollTop = position;
    this.onMove();
  }

  private topOf(message: Element): number {
    return message.getBoundingClientRect().top - this.list.getBoundingClientRect().top + this.list.scrollTop;
  }
}
