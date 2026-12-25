import type { CommandStep } from "./command-step.ts";
import type { FileChangeStep } from "./file-change-step.ts";
import type { FileReadStep } from "./file-read-step.ts";
import type { HookStep } from "./hook-step.ts";
import type { OtherStep } from "./other-step.ts";

export type Step = FileReadStep | FileChangeStep | CommandStep | HookStep | OtherStep;
