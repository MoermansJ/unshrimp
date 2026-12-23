import { randomUUID } from "node:crypto";
import type { WaitingRequest } from "./waiting-request.ts";

export class WaitingRequests<Answer> {
  private readonly waiting = new Map<string, WaitingRequest<Answer>>();

  constructor(
    private readonly refusal: Answer,
    private readonly onSettled: (exchangeId: string, requestId: string, answer: Answer) => void,
  ) {}

  has(requestId: string): boolean {
    return this.waiting.has(requestId);
  }

  ask(exchangeId: string, announce: (requestId: string) => void): Promise<Answer> {
    const requestId = randomUUID();
    return new Promise((answer) => {
      this.waiting.set(requestId, { exchangeId, answer });
      announce(requestId);
    });
  }

  settle(requestId: string, answer: Answer): void {
    const request = this.waiting.get(requestId);
    if (request === undefined) {
      return;
    }
    this.waiting.delete(requestId);
    this.onSettled(request.exchangeId, requestId, answer);
    request.answer(answer);
  }

  refuseAll(): void {
    for (const requestId of [...this.waiting.keys()]) {
      this.settle(requestId, this.refusal);
    }
  }
}
