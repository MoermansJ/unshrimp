import { isAbsolute, relative, resolve, sep } from "node:path";
import { SdkToolName } from "./sdk-message/sdk-tool-name.ts";

const PATH_FIELD_BY_TOOL: Record<string, string> = {
  [SdkToolName.Edit]: "file_path",
  [SdkToolName.NotebookEdit]: "notebook_path",
  [SdkToolName.Write]: "file_path",
};
const PROTECTED_NAMES: ReadonlySet<string> = new Set([
  ".bash_profile",
  ".bashrc",
  ".claude",
  ".claude.json",
  ".git",
  ".gitconfig",
  ".gitmodules",
  ".husky",
  ".idea",
  ".mcp.json",
  ".profile",
  ".vscode",
  ".zprofile",
  ".zshrc",
]);

export function changesFile(tool: string): boolean {
  return tool in PATH_FIELD_BY_TOOL;
}

export function changesOrdinaryProjectFile(tool: string, input: Record<string, unknown>, projectFolder: string): boolean {
  const path = input[PATH_FIELD_BY_TOOL[tool] ?? ""];
  if (typeof path !== "string") {
    return false;
  }
  const place = relative(projectFolder, resolve(projectFolder, path));
  const names = place.split(sep);
  const isInProject = place !== "" && !isAbsolute(place) && names[0] !== "..";
  return isInProject && !names.some((name) => PROTECTED_NAMES.has(name.toLowerCase().replace(/[ .]+$/, "")));
}
