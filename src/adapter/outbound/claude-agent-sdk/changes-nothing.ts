import { SdkToolName } from "./sdk-message/sdk-tool-name.ts";

const TOOLS_THAT_CHANGE_NOTHING: ReadonlySet<string> = new Set([
  SdkToolName.Agent,
  SdkToolName.Glob,
  SdkToolName.Grep,
  SdkToolName.Read,
  SdkToolName.TaskCreate,
  SdkToolName.TaskGet,
  SdkToolName.TaskList,
  SdkToolName.TaskUpdate,
  SdkToolName.TodoWrite,
  SdkToolName.ToolSearch,
]);

export function changesNothing(tool: string): boolean {
  return TOOLS_THAT_CHANGE_NOTHING.has(tool);
}
