import { PromptInput } from "../components/prompt-input/prompt-input.tsx";
import { ExchangeList } from "../components/exchange-list/exchange-list.tsx";
import { useConversation } from "../conversation/use-conversation.ts";

export function App() {
  const { exchanges, sendPrompt } = useConversation();

  return (
    <>
      <PromptInput onSubmit={sendPrompt} />
      <ExchangeList exchanges={exchanges} />
    </>
  );
}
