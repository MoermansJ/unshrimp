import { existsSync, readFileSync } from "node:fs";
import { basename, isAbsolute, join, relative } from "node:path";

export class RepositoryPlaces {
  constructor(
    private readonly projectFolder: string,
    private readonly file: string,
  ) {}

  find(repository: string): string | undefined {
    const path = this.all()[repository];
    return path !== undefined && existsSync(join(path, ".git")) ? path : undefined;
  }

  holdsRecords(repository: string): boolean {
    return repository === basename(this.projectFolder);
  }

  readonly shorten = (path: string): string => {
    for (const folder of Object.values(this.all())) {
      const place = relative(folder, path);
      if (place !== "" && !place.startsWith("..") && !isAbsolute(place)) {
        return place.replaceAll("\\", "/");
      }
    }
    return path;
  };

  private all(): Record<string, string> {
    return { ...this.readFile(), [basename(this.projectFolder)]: this.projectFolder };
  }

  private readFile(): Record<string, string> {
    try {
      const places = JSON.parse(readFileSync(this.file, "utf8")) as Record<string, unknown>;
      return Object.fromEntries(Object.entries(places).filter((each): each is [string, string] => typeof each[1] === "string"));
    } catch {
      return {};
    }
  }
}
