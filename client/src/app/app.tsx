import { ExchangeList } from "../components/exchange-list/exchange-list.tsx";
import { PromptInput } from "../components/prompt-input/prompt-input.tsx";
import { Sidebar } from "../components/sidebar/sidebar.tsx";
import { TitleBar } from "../components/title-bar/title-bar.tsx";
import { useConversation } from "../conversation/use-conversation.ts";
import { summarizeSession } from "../session/summarize-session.ts";

export function App() {
  const { exchanges, sendPrompt } = useConversation();

  return (
    <div className="app">
      <TitleBar />
      <div className="workspace">
        <Sidebar session={summarizeSession(exchanges)} />
        <main className="content">
          <div className="panel">
            <PromptInput onSubmit={sendPrompt} />
            <ExchangeList exchanges={exchanges} />
          </div>
        </main>
      </div>
    </div>
  );
}
