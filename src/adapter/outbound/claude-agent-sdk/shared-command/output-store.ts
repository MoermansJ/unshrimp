import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { join } from "node:path";

const KEPT_DAYS = 30;
const DAY_MS = 86_400_000;

export class OutputStore {
  constructor(readonly folder: string) {}

  prepare(): void {
    mkdirSync(this.folder, { recursive: true });
    const oldest = Date.now() - KEPT_DAYS * DAY_MS;
    for (const name of readdirSync(this.folder)) {
      const path = join(this.folder, name);
      if (name.endsWith(".txt") && statSync(path).mtimeMs < oldest) {
        rmSync(path);
      }
    }
  }

  save(output: string): string {
    const path = join(this.folder, `${randomUUID()}.txt`);
    writeFileSync(path, output);
    return path;
  }
}
