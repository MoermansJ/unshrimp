export function joinDrafts(...texts: (string | undefined)[]): string {
  return texts.filter(Boolean).join("\n");
}
