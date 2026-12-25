import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { FeatureRecord } from "../../../domain/stage/record/feature-record.ts";
import type { StageRecordPort } from "../../../usecase/port/outbound/stage-record-port/stage-record-port.ts";
import type { StageRecords } from "../../../usecase/port/outbound/stage-record-port/stage-records.ts";
import { isFeatureRecord } from "./is-feature-record.ts";

const FOLDER = "stages";

export class StageRecordFiles implements StageRecordPort {
  constructor(private readonly projectFolder: string) {}

  async read(): Promise<StageRecords> {
    const folder = join(this.projectFolder, FOLDER);
    const names = (await readdir(folder).catch(() => [])).filter((name) => name.endsWith(".json")).sort();
    const results = await Promise.all(names.map((name) => readRecord(join(folder, name))));
    return {
      records: results.filter((record) => record !== undefined),
      unreadable: names.filter((_, index) => results[index] === undefined).map((name) => `${FOLDER}/${name}`),
    };
  }
}

async function readRecord(path: string): Promise<FeatureRecord | undefined> {
  try {
    const record: unknown = JSON.parse(await readFile(path, "utf8"));
    return isFeatureRecord(record) ? record : undefined;
  } catch {
    return undefined;
  }
}
