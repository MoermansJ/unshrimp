import type { ExchangePartKind } from "./exchange-part-kind.ts";

export interface TextPart {
  kind: ExchangePartKind.Text;
  text: string;
}
