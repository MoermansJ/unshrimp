import type { MissingSession } from "./missing-session.ts";
import type { Turn } from "./turn.ts";

export type StageEntry = Turn | MissingSession;
