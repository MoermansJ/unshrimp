import type { ExchangePartKind } from "./exchange-part-kind.ts";

export interface NoticePart {
  kind: ExchangePartKind.Notice;
  text: string;
}
