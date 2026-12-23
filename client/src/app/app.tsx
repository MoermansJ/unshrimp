import { useState } from "react";
import { LeaveDialog } from "../components/leave-dialog/leave-dialog.tsx";
import { SessionView } from "../components/session-view/session-view.tsx";
import { Sidebar } from "../components/sidebar/sidebar.tsx";
import { StartScreen } from "../components/start-screen/start-screen.tsx";
import { TitleBar } from "../components/title-bar/title-bar.tsx";
import { isUnfinished } from "../conversation/is-unfinished.ts";
import { useConversation } from "../conversation/use-conversation.ts";
import { summarizeSession } from "../session/summarize-session.ts";
import { useLeaveWarning } from "../session/use-leave-warning.ts";

export function App() {
  const conversation = useConversation();
  const { projectFolder, sessions, session, exchanges, startProblem, openSession, leaveSession } = conversation;
  const [isLeaving, setIsLeaving] = useState(false);
  const isBusy = exchanges.some(isUnfinished);

  useLeaveWarning(isBusy);

  function leave(): void {
    setIsLeaving(false);
    leaveSession();
  }

  return (
    <div className="app">
      <TitleBar projectFolder={projectFolder} />
      <div className="workspace">
        <Sidebar
          session={session && summarizeSession(exchanges, session.title)}
          onNewSession={() => (isBusy ? setIsLeaving(true) : leave())}
        />
        <main className="content">
          <div className="panel">
            {session && <SessionView conversation={conversation} hasKeys={!isLeaving} />}
            {!session && sessions && <StartScreen sessions={sessions} problem={startProblem} onOpen={openSession} />}
          </div>
        </main>
      </div>
      {isLeaving && <LeaveDialog onStay={() => setIsLeaving(false)} onLeave={leave} />}
    </div>
  );
}
