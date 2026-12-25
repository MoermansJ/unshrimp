const RECORDING_CALL =
  /^node\s+(?:"[^"$`]*\bstage\.mjs"|'[^']*\bstage\.mjs'|[\w./\\:-]*\bstage\.mjs)\s+(?:start|turn|review|finish)\b(.*)$/s;
const QUOTED = /"(?:[^"\\$`]|\\.)*"|'[^']*'/g;
const MORE_THAN_TEXT = /[;&|<>\n$`]/;
const MARKER = /^aiup-stage (\{.*\})\s*$/gm;

interface StageMarker {
  stageId: string;
  title?: string;
  request?: string;
}

export function onlyRecords(command: string): boolean {
  const options = RECORDING_CALL.exec(command.trim())?.[1];
  return options !== undefined && !MORE_THAN_TEXT.test(options.replace(QUOTED, ""));
}

export function readMarkers(output: string): StageMarker[] {
  return [...output.matchAll(MARKER)].flatMap(([, json = ""]) => {
    try {
      const { stageId, title, request } = JSON.parse(json) as Record<string, unknown>;
      return typeof stageId === "string" && (typeof title === "string" || typeof request === "string")
        ? [
            {
              stageId,
              ...(typeof title === "string" && { title }),
              ...(typeof request === "string" && { request }),
            },
          ]
        : [];
    } catch {
      return [];
    }
  });
}
