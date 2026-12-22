export enum MessageType {
  Prompt = "prompt",
  ReplyChunk = "reply_chunk",
  ReplyComplete = "reply_complete",
  ToolDenied = "tool_denied",
  ApprovalRequest = "approval_request",
  ApprovalAnswer = "approval_answer",
  ApprovalResolved = "approval_resolved",
  Error = "error",
}
