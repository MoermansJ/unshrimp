import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, relative } from "node:path";
import type { StepContent } from "../../../../domain/stage/step/step-content.ts";
import { StepContentKind } from "../../../../domain/stage/step/step-content-kind.ts";
import { readCommandResult } from "../command/command-result.ts";
import { changesFile } from "../file-changes.ts";
import type { StoredBlock } from "../history/stored-block.ts";
import { textsOf } from "../history/stored-input.ts";
import { SdkContentBlockType } from "../sdk-message/sdk-content-block-type.ts";
import { SdkToolName } from "../sdk-message/sdk-tool-name.ts";
import { readHunks } from "./file-change.ts";
import type { HookAttachment } from "./hook-attachment.ts";
import type { SessionEntry } from "./session-entry.ts";

const COMMANDS: ReadonlySet<string> = new Set([SdkToolName.Bash, SdkToolName.PowerShell]);

export function readStepContent(entries: SessionEntry[], stepId: string, claudeFolder: string): StepContent | undefined {
  const [toolUseId = "", scan] = stepId.split(":");
  const hook = entries.find(({ uuid, attachment }) =>
    scan === undefined
      ? uuid === stepId && attachment !== undefined
      : attachment !== undefined && "toolUseID" in attachment && attachment.toolUseID === toolUseId && "blockingError" in attachment,
  )?.attachment as HookAttachment | undefined;
  if (hook !== undefined || scan !== undefined) {
    return hook && logOf([hook.blockingError?.blockingError, hook.stdout, hook.stderr].filter(Boolean).join("\n"));
  }
  const call = blocksOf(entries).find(({ block: { type, id } }) => type === SdkContentBlockType.ToolUse && id === stepId);
  const result = blocksOf(entries).find(({ block }) => block.tool_use_id === stepId);
  if (call === undefined || result === undefined) {
    return undefined;
  }
  const { name = "", input = {} } = call.block;
  const { content, is_error: isError = false } = result.block;
  const output = result.entry.toolUseResult;
  if (changesFile(name) && !isError) {
    return { kind: StepContentKind.Diff, hunks: readHunks(input, output) };
  }
  if (COMMANDS.has(name)) {
    const { text, fullOutputPath } = readCommandResult(output, content, isError);
    return logOf((fullOutputPath && readFullOutput(fullOutputPath, claudeFolder)) || text || (isError ? textOf(content) : ""));
  }
  return logOf(textOf(content));
}

function blocksOf(entries: SessionEntry[]): { entry: SessionEntry; block: StoredBlock }[] {
  return entries.flatMap((entry) => {
    const content = entry.message?.content;
    return Array.isArray(content) ? content.map((block) => ({ entry, block })) : [];
  });
}

function readFullOutput(path: string, claudeFolder: string): string | undefined {
  const place = relative(claudeFolder, path);
  const isInside = place !== "" && !place.startsWith("..") && !isAbsolute(place);
  return isInside && existsSync(path) ? readFileSync(path, "utf8") : undefined;
}

function textOf(content: unknown): string {
  return typeof content === "string" || Array.isArray(content) ? textsOf(content as string | StoredBlock[]).join("\n") : "";
}

function logOf(text: string): StepContent {
  return { kind: StepContentKind.Log, text };
}
