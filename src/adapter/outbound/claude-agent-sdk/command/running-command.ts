import type { GrowingFile } from "./growing-file.ts";

export interface RunningCommand {
  shown: string;
  file?: GrowingFile;
}
