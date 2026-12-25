import type { HookAttachment } from "./hook-attachment.ts";

const SCRIPT = /([\w.-]+)\.[cm]?[jt]s\b/;

export function hookName({ command, blockingError, hookName: event = "hook" }: HookAttachment): string {
  return SCRIPT.exec(command ?? blockingError?.command ?? blockingError?.blockingError ?? "")?.[1] ?? event;
}
