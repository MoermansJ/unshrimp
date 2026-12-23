import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { EffortLevel } from "../../../domain/settings/effort-level.ts";
import type { RememberedChoice } from "../../../domain/settings/remembered-choice.ts";
import type { ChoiceStorePort } from "../../../usecase/port/outbound/choice-store-port/choice-store-port.ts";

export class SettingsFile implements ChoiceStorePort {
  constructor(private readonly path: string) {}

  load(): RememberedChoice {
    const { model, effort } = this.read();
    const knownEffort = Object.values(EffortLevel).find((level) => level === effort);
    return { ...(typeof model === "string" && model !== "" ? { model } : {}), ...(knownEffort && { effort: knownEffort }) };
  }

  save({ model, effort }: RememberedChoice): void {
    const contents = JSON.stringify({ ...this.read(), model, effort }, null, 2);
    mkdirSync(dirname(this.path), { recursive: true });
    const unfinished = `${this.path}.new`;
    writeFileSync(unfinished, `${contents}\n`);
    renameSync(unfinished, this.path);
  }

  private read(): Record<string, unknown> {
    try {
      const contents: unknown = JSON.parse(readFileSync(this.path, "utf8"));
      return typeof contents === "object" && contents !== null ? (contents as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
}
