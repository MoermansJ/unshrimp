import { useRef, useState } from "react";
import { useApprovalShortcuts } from "../components/approval-card/use-approval-shortcuts.ts";
import { BackgroundButton } from "../components/background-button/background-button.tsx";
import { useBackgroundShortcut } from "../components/background-button/use-background-shortcut.ts";
import { ExchangeList } from "../components/exchange-list/exchange-list.tsx";
import { PromptInput } from "../components/prompt-input/prompt-input.tsx";
import type { QuestionCardHandle } from "../components/question-card/question-card-handle.ts";
import type { OpenPicker } from "../components/session-controls/open-picker.ts";
import { SessionControls } from "../components/session-controls/session-controls.tsx";
import { Sidebar } from "../components/sidebar/sidebar.tsx";
import { StopButton } from "../components/stop-button/stop-button.tsx";
import { useStopShortcut } from "../components/stop-button/use-stop-shortcut.ts";
import { SuggestionMenu } from "../components/suggestion-menu/suggestion-menu.tsx";
import { TitleBar } from "../components/title-bar/title-bar.tsx";
import { ExchangeKind } from "../conversation/exchange-kind.ts";
import { ExchangePartKind } from "../conversation/exchange-part-kind.ts";
import { ExchangeStatus } from "../conversation/exchange-status.ts";
import { readCommand } from "../conversation/read-command.ts";
import { useConversation } from "../conversation/use-conversation.ts";
import { waitingRequests } from "../conversation/waiting-requests.ts";
import { useReplyMode } from "../reply-mode/use-reply-mode.ts";
import { summarizeSession } from "../session/summarize-session.ts";

export function App() {
  const conversation = useConversation();
  const { exchanges, draft, setAsideDraft, settings, suggestion, setDraft, takeBack, stop, moveToBackground } = conversation;
  const [openPicker, setOpenPicker] = useState<OpenPicker>();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const questionRef = useRef<QuestionCardHandle>(null);
  const waiting = exchanges.toReversed().flatMap(waitingRequests);
  const [firstRequest] = waiting;
  const working = exchanges.find((exchange) => exchange.status === ExchangeStatus.Working);
  const runningCommand = working?.kind === ExchangeKind.Command ? working : undefined;
  const queued = exchanges.find((exchange) => exchange.status === ExchangeStatus.Queued);
  const isReplying = setAsideDraft !== undefined;
  const canSuggest = draft === "" && exchanges[0]?.id === suggestion?.exchangeId;

  useApprovalShortcuts(
    firstRequest?.kind === ExchangePartKind.Approval ? firstRequest.requestId : undefined,
    conversation.answerApproval,
  );
  useStopShortcut(firstRequest === undefined ? working?.id : undefined, stop);
  useBackgroundShortcut(runningCommand?.id, moveToBackground);
  useReplyMode(
    firstRequest?.kind === ExchangePartKind.Question ? firstRequest.requestId : undefined,
    conversation.startReply,
    conversation.endReply,
  );

  function focusInput(): void {
    inputRef.current?.focus();
  }

  function takeBackIntoInput(exchangeId: string): void {
    takeBack(exchangeId);
    focusInput();
  }

  function fillIn(text: string): void {
    setDraft(text);
    focusInput();
  }

  function submit(text: string): void {
    if (isReplying && readCommand(text) === undefined && questionRef.current !== null) {
      questionRef.current.answer(text);
      setDraft("");
    } else {
      conversation.sendInput(text);
    }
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
              isReplying={isReplying}
              inputRef={inputRef}
              controls={
                <>
                  {settings && (
                    <SessionControls
                      settings={settings}
                      openPicker={openPicker}
                      onOpen={setOpenPicker}
                      onMode={conversation.chooseMode}
                      onModel={conversation.chooseModel}
                      onEffort={conversation.chooseEffort}
                    />
                  )}
                  {working && <StopButton hasShortcut={!firstRequest} onStop={() => stop(working.id)} />}
                  {runningCommand && <BackgroundButton onMove={() => moveToBackground(runningCommand.id)} />}
                </>
              }
              problem={conversation.problem}
              onChange={setDraft}
              onSubmit={submit}
              onTakeBack={() => queued && takeBackIntoInput(queued.id)}
            />
            {suggestion && canSuggest && (
              <SuggestionMenu
                label="Suggested prompt"
                suggestions={[suggestion.text]}
                hasKeys={openPicker === undefined}
                onChoose={() => fillIn(suggestion.text)}
              />
            )}
            <ExchangeList
              exchanges={exchanges}
              waiting={waiting}
              questionRef={questionRef}
              hasQuestionKeys={isReplying && draft === "" && openPicker === undefined}
              onStop={stop}
              onTakeBack={takeBackIntoInput}
              onType={focusInput}
              onApproval={conversation.answerApproval}
              onAnswer={conversation.answerQuestion}
            />
          </div>
        </main>
      </div>
    </div>
  );
}
