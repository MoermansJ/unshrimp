import type { MessageExtent } from "./message-extent.ts";

const TOLERANCE_PX = 1;

export class GrowthFollower {
  private isAtEnd = true;
  private growing: Element | undefined;

  follows(message: Element | undefined): boolean {
    return this.isAtEnd && isReply(message);
  }

  isFollowing(message: Element | undefined): boolean {
    return this.isAtEnd && isBeingWritten(message);
  }

  start(message: Element | undefined): void {
    this.isAtEnd ||= isBeingWritten(message);
  }

  leave(): void {
    this.isAtEnd = false;
  }

  moved(messages: MessageExtent[], focused: Element | undefined, position: number): void {
    const message = messages.find(({ key }) => key === focused);
    if (message !== undefined && isReply(message.key)) {
      this.isAtEnd = position >= message.end - TOLERANCE_PX;
    }
  }

  nextPosition(messages: MessageExtent[], focused: Element | undefined, position: number): number {
    const message = messages.find(({ key }) => key === focused);
    const isGrowing = isBeingWritten(focused);
    const wasGrowing = focused !== undefined && this.growing === focused;
    this.growing = isGrowing ? focused : undefined;
    const follows = message !== undefined && this.isAtEnd && (isGrowing || wasGrowing);
    return follows ? Math.max(position, message.end) : position;
  }
}

export function isBeingWritten(message: Element | undefined): boolean {
  return message?.getAttribute("aria-busy") === "true";
}

function isReply(message: Element | undefined): boolean {
  return message?.hasAttribute("aria-busy") ?? false;
}
