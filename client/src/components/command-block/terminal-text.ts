const ESCAPE_CODES = /\u001b(?:\][^\u0007\u001b]*(?:\u0007|\u001b\\)|\[[0-?]*[ -/]*[@-~]|[@-Z\\-_])/g;
const OVERWRITTEN = /[^\n]*\r(?=[^\r\n])/g;

export function terminalText(output: string): string {
  return output.replace(ESCAPE_CODES, "").replaceAll(/\r+\n/g, "\n").replace(OVERWRITTEN, "").trimEnd();
}
