import type { CommandAction } from "./command-action.ts";
import type { FileEditAction } from "./file-edit-action.ts";
import type { FileWriteAction } from "./file-write-action.ts";
import type { OtherAction } from "./other-action.ts";

export type ApprovalAction = CommandAction | FileEditAction | FileWriteAction | OtherAction;
