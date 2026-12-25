import type { StoredCommand } from "./stored-command.ts";
import type { StoredBlock } from "./stored-block.ts";

const IGNORED_STARTS = [
  "<ide_",
  "<local-command-",
  "<system-reminder>",
  "<task-notification>",
  "Base directory for this skill:",
  "Caveat: ",
  "This session is being continued from a previous conversation",
];
const TYPED_COMMAND =
  /<bash-input>([\s\S]*?)<\/bash-input>|<bash-stdout>([\s\S]*?)<\/bash-stdout>(?:<bash-stderr>([\s\S]*?)<\/bash-stderr>)?/g;
const INTERRUPTED = "[Request interrupted by user";

export function isInterruption(text: string): boolean {
  return text.startsWith(INTERRUPTED);
}

export function readTypedCommands(text: string): { commands: StoredCommand[]; rest: string } {
  if (!text.startsWith("<bash-")) {
    return { commands: [], rest: text };
  }
  const commands = [...text.matchAll(TYPED_COMMAND)].map(([, command, output = "", errors = ""]) =>
    command === undefined ? { output, errors } : { command },
  );
  return { commands, rest: text.replace(TYPED_COMMAND, "").trim() };
}

export function readPrompt(text: string): string | undefined {
  const skill = readTag(text, "command-name");
  if (text.startsWith("<command-") && skill !== undefined) {
    return [skill, readTag(text, "command-args")].filter(Boolean).join(" ");
  }
  const isIgnored = text.trim() === "" || IGNORED_STARTS.some((start) => text.startsWith(start));
  return isIgnored ? undefined : text;
}

export function textsOf(content: string | StoredBlock[]): string[] {
  return typeof content === "string" ? [content] : content.flatMap(({ text }) => (text === undefined ? [] : [text]));
}

function readTag(text: string, tag: string): string | undefined {
  return new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(text)?.[1];
}
