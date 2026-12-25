import type { Interrupted } from "./interrupted.ts";
import type { MessageWritten } from "./message-written.ts";
import type { StepRan } from "./step-ran.ts";
import type { TurnNamed } from "./turn-named.ts";

export type SessionEvent = MessageWritten | Interrupted | StepRan | TurnNamed;
