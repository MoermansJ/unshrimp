export interface HookAttachment {
  type: "hook_success" | "hook_non_blocking_error" | "hook_blocking_error";
  hookEvent?: string;
  hookName?: string;
  toolUseID?: string;
  command?: string;
  stdout?: string;
  stderr?: string;
  exitCode?: number;
  blockingError?: { blockingError?: string; command?: string };
}
