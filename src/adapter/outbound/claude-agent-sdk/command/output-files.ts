import { readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SUFFIX = ".output";

export class OutputFiles {
  private folder: string | undefined;

  constructor(private readonly root = process.env.CLAUDE_CODE_TMPDIR ?? tmpdir()) {}

  list(sessionId: string): string[] {
    this.folder ??= this.find(sessionId);
    return this.folder === undefined ? [] : namesIn(this.folder).filter((name) => name.endsWith(SUFFIX));
  }

  nameOf(taskId: string): string {
    return taskId + SUFFIX;
  }

  pathOf(name: string): string {
    return join(this.folder ?? this.root, name);
  }

  private find(sessionId: string): string | undefined {
    return namesIn(this.root)
      .filter((name) => name.startsWith("claude"))
      .flatMap((name) => namesIn(join(this.root, name)).map((project) => join(this.root, name, project)))
      .filter((project) => namesIn(project).includes(sessionId))
      .map((project) => join(project, sessionId, "tasks"))
      .find((tasks) => namesIn(tasks).length > 0);
  }
}

function namesIn(folder: string): string[] {
  try {
    return readdirSync(folder);
  } catch {
    return [];
  }
}
