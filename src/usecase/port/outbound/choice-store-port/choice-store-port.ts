import type { RememberedChoice } from "../../../../domain/settings/remembered-choice.ts";

export interface ChoiceStorePort {
  load(): RememberedChoice;
  save(choice: RememberedChoice): void;
}
