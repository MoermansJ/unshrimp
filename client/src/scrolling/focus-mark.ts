export class FocusMark {
  private readonly list: HTMLElement;
  private message: Element | undefined;
  private place = 0;

  constructor(list: HTMLElement) {
    this.list = list;
  }

  show(message: Element | undefined): void {
    if (message !== this.message) {
      this.message?.removeAttribute("aria-current");
      message?.setAttribute("aria-current", "true");
      this.message = message;
    }
    this.rememberPlace();
  }

  rememberPlace(): void {
    this.place = this.currentPlace();
  }

  keepInPlace(): void {
    const shift = this.currentPlace() - this.place;
    if (shift !== 0) {
      this.list.scrollTop += shift;
      this.rememberPlace();
    }
  }

  private currentPlace(): number {
    return this.message === undefined
      ? 0
      : this.message.getBoundingClientRect().top - this.list.getBoundingClientRect().top;
  }
}
