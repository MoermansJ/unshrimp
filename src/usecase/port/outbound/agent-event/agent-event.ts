import type { AgentAutoEndedEvent } from "./agent-auto-ended-event.ts";
import type { AgentChunkEvent } from "./agent-chunk-event.ts";
import type { AgentCommandEndedEvent } from "./agent-command-ended-event.ts";
import type { AgentCommandOutputEvent } from "./agent-command-output-event.ts";
import type { AgentCommandStartedEvent } from "./agent-command-started-event.ts";
import type { AgentFileChangedEvent } from "./agent-file-changed-event.ts";
import type { AgentPromptStartedEvent } from "./agent-prompt-started-event.ts";
import type { AgentSuggestionEvent } from "./agent-suggestion-event.ts";
import type { AgentToolDeniedEvent } from "./agent-tool-denied-event.ts";
import type { AgentTurnEndedEvent } from "./agent-turn-ended-event.ts";

export type AgentEvent =
  | AgentAutoEndedEvent
  | AgentFileChangedEvent
  | AgentPromptStartedEvent
  | AgentChunkEvent
  | AgentCommandStartedEvent
  | AgentCommandOutputEvent
  | AgentCommandEndedEvent
  | AgentSuggestionEvent
  | AgentToolDeniedEvent
  | AgentTurnEndedEvent;
