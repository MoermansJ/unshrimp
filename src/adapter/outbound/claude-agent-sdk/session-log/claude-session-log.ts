import { createReadStream } from "node:fs";
import { open, readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { createInterface } from "node:readline";
import type { StepContent } from "../../../../domain/stage/step/step-content.ts";
import type { SessionEvent } from "../../../../usecase/port/outbound/session-log-port/session-event.ts";
import type { SessionLogPort } from "../../../../usecase/port/outbound/session-log-port/session-log-port.ts";
import { readStepContent } from "./read-step-content.ts";
import { SessionEventReader } from "./session-event-reader.ts";
import type { SessionEntry } from "./session-entry.ts";

const SESSION_ID = /^[\w-]+$/;
const LINE_END = 10;

interface ReadSoFar {
  path: string;
  size: number;
  reader: SessionEventReader;
}

export class ClaudeSessionLog implements SessionLogPort {
  private readonly known = new Map<string, ReadSoFar>();

  constructor(
    private readonly claudeFolder: string,
    private readonly shorten: (path: string) => string,
  ) {}

  async read(sessionId: string): Promise<SessionEvent[] | undefined> {
    const path = await this.find(sessionId);
    if (path === undefined) {
      this.known.delete(sessionId);
      return undefined;
    }
    const { size } = await stat(path);
    let known = this.known.get(sessionId);
    if (known === undefined || known.path !== path || size < known.size) {
      known = { path, size: 0, reader: new SessionEventReader(sessionId, this.shorten) };
      this.known.set(sessionId, known);
    }
    if (size > known.size) {
      const start = known.size;
      const added = await readPart(path, start, size - start);
      const end = added.lastIndexOf(LINE_END) + 1;
      if (known.size === start) {
        known.size = start + end;
        added.subarray(0, end).toString("utf8").split("\n").forEach((line) => addLine(known.reader, line));
      }
    }
    return known.reader.events;
  }

  async contentOf(sessionId: string, stepId: string): Promise<StepContent | undefined> {
    const path = await this.find(sessionId);
    const [searched = ""] = stepId.split(":");
    if (path === undefined || searched === "") {
      return undefined;
    }
    const entries: SessionEntry[] = [];
    for await (const line of createInterface({ input: createReadStream(path), crlfDelay: Infinity })) {
      if (line.includes(searched)) {
        entries.push(...parseLine(line));
      }
    }
    return readStepContent(entries, stepId, this.claudeFolder);
  }

  private async find(sessionId: string): Promise<string | undefined> {
    if (!SESSION_ID.test(sessionId)) {
      return undefined;
    }
    const projects = join(this.claudeFolder, "projects");
    const known = this.known.get(sessionId)?.path;
    const folders = await readdir(projects).catch(() => []);
    for (const path of [...(known ? [known] : []), ...folders.map((name) => join(projects, name, `${sessionId}.jsonl`))]) {
      if (await stat(path).then((found) => found.isFile(), () => false)) {
        return path;
      }
    }
    return undefined;
  }
}

async function readPart(path: string, start: number, length: number): Promise<Buffer> {
  const file = await open(path);
  try {
    const { buffer, bytesRead } = await file.read(Buffer.alloc(length), 0, length, start);
    return buffer.subarray(0, bytesRead);
  } finally {
    await file.close();
  }
}

function addLine(reader: SessionEventReader, line: string): void {
  for (const entry of parseLine(line)) {
    try {
      reader.add(entry);
    } catch {
      continue;
    }
  }
}

function parseLine(line: string): SessionEntry[] {
  try {
    const entry: unknown = JSON.parse(line);
    return typeof entry === "object" && entry !== null ? [entry as SessionEntry] : [];
  } catch {
    return [];
  }
}
