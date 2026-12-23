export function readCommand(text: string): string | undefined {
  return text.startsWith("!") ? text.slice(1).trim() : undefined;
}
