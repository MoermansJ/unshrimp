import type { ApprovalPart } from "./approval-part.ts";
import type { CommandPart } from "./command-part.ts";
import type { FileChangePart } from "./file-change-part.ts";
import type { NoticePart } from "./notice-part.ts";
import type { QuestionPart } from "./question-part.ts";
import type { TextPart } from "./text-part.ts";

export type ExchangePart = TextPart | ApprovalPart | QuestionPart | CommandPart | FileChangePart | NoticePart;
