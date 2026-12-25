import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ScanLogPort } from "../../../usecase/port/outbound/scan-log-port/scan-log-port.ts";
import type { Scan } from "../../../usecase/port/outbound/scan-log-port/scan.ts";

const SESSION_ID = /^[\w-]+$/;

export class ScanLog implements ScanLogPort {
  constructor(private readonly folder: string) {}

  async read(sessionIds: string[]): Promise<Scan[]> {
    const scans = await Promise.all(sessionIds.filter((id) => SESSION_ID.test(id)).map((id) => this.readSession(id)));
    return scans.flat();
  }

  private async readSession(sessionId: string): Promise<Scan[]> {
    const folder = join(this.folder, sessionId);
    const names = (await readdir(folder).catch(() => [])).filter((name) => name.endsWith(".jsonl"));
    const days = await Promise.all(names.sort().map((name) => readFile(join(folder, name), "utf8").catch(() => "")));
    return days.flatMap((day) => day.split("\n")).flatMap((line) => parseScan(line));
  }
}

function parseScan(line: string): Scan[] {
  try {
    const scan = JSON.parse(line) as Partial<Scan>;
    const isScan =
      typeof scan.id === "string" &&
      typeof scan.hook === "string" &&
      typeof scan.sessionId === "string" &&
      typeof scan.time === "number" &&
      typeof scan.file === "string" &&
      Array.isArray(scan.findings);
    return isScan ? [scan as Scan] : [];
  } catch {
    return [];
  }
}
