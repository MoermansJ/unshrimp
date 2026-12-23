import type { InputKind } from "./input-kind.ts";

export interface PendingInput {
  kind: InputKind;
  exchangeId: string;
  text: string;
}
