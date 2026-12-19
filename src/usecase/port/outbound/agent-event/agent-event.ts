import type { AgentChunkEvent } from "./agent-chunk-event.ts";
import type { AgentCompleteEvent } from "./agent-complete-event.ts";
import type { AgentToolDeniedEvent } from "./agent-tool-denied-event.ts";

export type AgentEvent = AgentChunkEvent | AgentCompleteEvent | AgentToolDeniedEvent;
