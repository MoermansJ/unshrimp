import { useRef } from "react";
import { useApprovalShortcuts } from "../components/approval-card/use-approval-shortcuts.ts";
import { ExchangeList } from "../components/exchange-list/exchange-list.tsx";
import { PromptInput } from "../components/prompt-input/prompt-input.tsx";
import { Sidebar } from "../components/sidebar/sidebar.tsx";
import { StopButton } from "../components/stop-button/stop-button.tsx";
import { useStopShortcut } from "../components/stop-button/use-stop-shortcut.ts";
import { TitleBar } from "../components/title-bar/title-bar.tsx";
import { ApprovalStatus } from "../conversation/approval-status.ts";
import { approvalsWithStatus } from "../conversation/approvals-with-status.ts";
import { ExchangeStatus } from "../conversation/exchange-status.ts";
import { useConversation } from "../conversation/use-conversation.ts";
import { summarizeSession } from "../session/summarize-session.ts";

export function App() {
  const { exchanges, draft, setDraft, sendPrompt, takeBack, stop, answerApproval } = useConversation();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const waiting = exchanges.toReversed().flatMap((exchange) => approvalsWithStatus(exchange, ApprovalStatus.Waiting));
  const working = exchanges.find((exchange) => exchange.status === ExchangeStatus.Working);
  const queued = exchanges.find((exchange) => exchange.status === ExchangeStatus.Queued);
  useApprovalShortcuts(waiting[0]?.requestId, answerApproval);
  useStopShortcut(waiting.length === 0 ? working?.id : undefined, stop);

  function takeBackIntoInput(exchangeId: string): void {
    takeBack(exchangeId);
    inputRef.current?.focus();
  }

  return (
    <div className="app">
      <TitleBar />
      <div className="workspace">
        <Sidebar session={summarizeSession(exchanges)} />
        <main className="content">
          <div className="panel">
            <PromptInput
              value={draft}
              inputRef={inputRef}
              controls={working && <StopButton hasShortcut={waiting.length === 0} onStop={() => stop(working.id)} />}
              onChange={setDraft}
              onSubmit={sendPrompt}
              onTakeBack={() => queued && takeBackIntoInput(queued.id)}
            />
            <ExchangeList
              exchanges={exchanges}
              waiting={waiting}
              onTakeBack={takeBackIntoInput}
              onAnswer={answerApproval}
            />
          </div>
        </main>
      </div>
    </div>
  );
}
