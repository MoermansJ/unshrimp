import { useApprovalShortcuts } from "../components/approval-card/use-approval-shortcuts.ts";
import { ExchangeList } from "../components/exchange-list/exchange-list.tsx";
import { PromptInput } from "../components/prompt-input/prompt-input.tsx";
import { Sidebar } from "../components/sidebar/sidebar.tsx";
import { TitleBar } from "../components/title-bar/title-bar.tsx";
import { ApprovalStatus } from "../conversation/approval-status.ts";
import { approvalsWithStatus } from "../conversation/approvals-with-status.ts";
import { useConversation } from "../conversation/use-conversation.ts";
import { summarizeSession } from "../session/summarize-session.ts";

export function App() {
  const { exchanges, sendPrompt, answerApproval } = useConversation();
  const waiting = exchanges.toReversed().flatMap((exchange) => approvalsWithStatus(exchange, ApprovalStatus.Waiting));
  useApprovalShortcuts(waiting[0]?.requestId, answerApproval);

  return (
    <div className="app">
      <TitleBar />
      <div className="workspace">
        <Sidebar session={summarizeSession(exchanges)} />
        <main className="content">
          <div className="panel">
            <PromptInput onSubmit={sendPrompt} />
            <ExchangeList exchanges={exchanges} waiting={waiting} onAnswer={answerApproval} />
          </div>
        </main>
      </div>
    </div>
  );
}
