export enum AgentEventKind {
  PromptStarted = "prompt-started",
  Chunk = "chunk",
  CommandStarted = "command-started",
  CommandOutput = "command-output",
  CommandEnded = "command-ended",
  ToolDenied = "tool-denied",
  TurnEnded = "turn-ended",
  Suggestion = "suggestion",
}
