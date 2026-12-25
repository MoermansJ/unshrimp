import type { ReactNode } from "react";
import type { CommandPart } from "../../conversation/command-part.ts";

export interface CommandBlockProps {
  part: CommandPart;
  startsOpen?: boolean;
  isInBackground?: boolean;
  children?: ReactNode;
}
