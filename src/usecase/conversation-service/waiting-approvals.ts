import { randomUUID } from "node:crypto";
import type { ApprovalAction } from "../../domain/approval/approval-action.ts";
import { MessageType } from "../../domain/message/message-type.ts";
import type { ServerMessage } from "../../domain/message/server-message.ts";
import type { WaitingApproval } from "./waiting-approval.ts";

export class WaitingApprovals {
  private readonly waiting = new Map<string, WaitingApproval>();

  constructor(private readonly send: (message: ServerMessage) => void) {}

  has(requestId: string): boolean {
    return this.waiting.has(requestId);
  }

  ask(exchangeId: string, action: ApprovalAction): Promise<boolean> {
    const requestId = randomUUID();
    return new Promise((answer) => {
      this.waiting.set(requestId, { exchangeId, answer });
      this.send({ type: MessageType.ApprovalRequest, exchangeId, requestId, action });
    });
  }

  settle(requestId: string, approved: boolean): void {
    const request = this.waiting.get(requestId);
    if (request === undefined) {
      return;
    }
    this.waiting.delete(requestId);
    this.send({ type: MessageType.ApprovalResolved, exchangeId: request.exchangeId, requestId, approved });
    request.answer(approved);
  }

  declineAll(): void {
    for (const requestId of [...this.waiting.keys()]) {
      this.settle(requestId, false);
    }
  }
}
