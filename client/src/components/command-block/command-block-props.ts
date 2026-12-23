import type { ReactNode } from "react";
import type { CommandPart } from "../../conversation/command-part.ts";

export interface CommandBlockProps {
  part: CommandPart;
  isInBackground?: boolean;
  children?: ReactNode;
}
