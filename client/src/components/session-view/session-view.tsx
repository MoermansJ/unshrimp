import { useRef, useState } from "react";
import { useApprovalShortcuts } from "../approval-card/use-approval-shortcuts.ts";
import { BackgroundButton } from "../background-button/background-button.tsx";
import { useBackgroundShortcut } from "../background-button/use-background-shortcut.ts";
import { ExchangeList } from "../exchange-list/exchange-list.tsx";
import { PromptInput } from "../prompt-input/prompt-input.tsx";
import type { QuestionCardHandle } from "../question-card/question-card-handle.ts";
import type { OpenPicker } from "../session-controls/open-picker.ts";
import { SessionControls } from "../session-controls/session-controls.tsx";
import { StopButton } from "../stop-button/stop-button.tsx";
import { useStopShortcut } from "../stop-button/use-stop-shortcut.ts";
import { SuggestionMenu } from "../suggestion-menu/suggestion-menu.tsx";
import { ExchangeKind } from "../../conversation/exchange-kind.ts";
import { ExchangePartKind } from "../../conversation/exchange-part-kind.ts";
import { ExchangeStatus } from "../../conversation/exchange-status.ts";
import { readCommand } from "../../conversation/read-command.ts";
import { waitingRequests } from "../../conversation/waiting-requests.ts";
import { useReplyMode } from "../../reply-mode/use-reply-mode.ts";
import type { SessionViewProps } from "./session-view-props.ts";
import { STARTING_OPTIONS } from "./starting-options.ts";

export function SessionView({ conversation, hasKeys }: SessionViewProps) {
  const { session, exchanges, draft, setAsideDraft, settings, suggestion, setDraft, takeBack, stop, moveToBackground } = conversation;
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

  const canStart = session?.isFresh && exchanges.length === 0 && draft === "";
  const hasMenuKeys = hasKeys && openPicker === undefined;

  useApprovalShortcuts(
    hasKeys && firstRequest?.kind === ExchangePartKind.Approval ? firstRequest.requestId : undefined,
    conversation.answerApproval,
  );
  useStopShortcut(hasKeys && firstRequest === undefined ? working?.id : undefined, stop);
  useBackgroundShortcut(hasKeys ? runningCommand?.id : undefined, moveToBackground);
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
    <>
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
      {canStart && (
        <SuggestionMenu
          label="Starting options"
          suggestions={STARTING_OPTIONS.map(({ label }) => label)}
          hasKeys={hasMenuKeys}
          onChoose={(index) => fillIn(STARTING_OPTIONS[index].input)}
        />
      )}
      {suggestion && canSuggest && (
        <SuggestionMenu
          label="Suggested prompt"
          suggestions={[suggestion.text]}
          hasKeys={hasMenuKeys}
          onChoose={() => fillIn(suggestion.text)}
        />
      )}
      <ExchangeList
        exchanges={exchanges}
        waiting={waiting}
        questionRef={questionRef}
        hasQuestionKeys={isReplying && draft === "" && hasMenuKeys}
        onStop={stop}
        onTakeBack={takeBackIntoInput}
        onType={focusInput}
        onApproval={conversation.answerApproval}
        onAnswer={conversation.answerQuestion}
      />
    </>
  );
}
