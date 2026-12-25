import { useState } from "react";
import { LeaveDialog } from "../components/leave-dialog/leave-dialog.tsx";
import { SessionView } from "../components/session-view/session-view.tsx";
import { Sidebar } from "../components/sidebar/sidebar.tsx";
import { StagesView } from "../components/stages-view/stages-view.tsx";
import { StartScreen } from "../components/start-screen/start-screen.tsx";
import { TitleBar } from "../components/title-bar/title-bar.tsx";
import { View } from "../components/view-switch/view.ts";
import { useConnection } from "../connection/use-connection.ts";
import { isUnfinished } from "../conversation/is-unfinished.ts";
import { useConversation } from "../conversation/use-conversation.ts";
import { summarizeSession } from "../session/summarize-session.ts";
import { useLeaveWarning } from "../session/use-leave-warning.ts";
import { useStages } from "../stages/use-stages.ts";

export function App() {
  const [view, setView] = useState(View.Cli);
  const [isLeaving, setIsLeaving] = useState(false);
  const connection = useConnection();
  const conversation = useConversation(connection);
  const stages = useStages(connection, view === View.Stages);
  const { projectFolder, sessions, session, exchanges, startProblem, openSession, leaveSession } = conversation;
  const isBusy = exchanges.some(isUnfinished);
  const isCli = view === View.Cli;

  useLeaveWarning(isBusy);

  function leave(): void {
    setIsLeaving(false);
    setView(View.Cli);
    leaveSession();
  }

  return (
    <div className="app">
      <TitleBar projectFolder={projectFolder} />
      <div className="workspace">
        <Sidebar
          view={view}
          session={session && summarizeSession(exchanges, session.title)}
          onView={setView}
          onNewSession={() => (isBusy ? setIsLeaving(true) : leave())}
        />
        <main className="content">
          <div className={`panel ${isCli ? "" : "away"}`} inert={!isCli}>
            {session && <SessionView conversation={conversation} hasKeys={isCli && !isLeaving} />}
            {!session && sessions && isCli && (
              <StartScreen sessions={sessions} problem={startProblem} onOpen={openSession} />
            )}
          </div>
          {stages.list || !isCli ? (
            <div className={`stages-panel ${isCli ? "away" : ""}`} inert={isCli}>
              <StagesView stages={stages} />
            </div>
          ) : null}
        </main>
      </div>
      {isLeaving && <LeaveDialog onStay={() => setIsLeaving(false)} onLeave={leave} />}
    </div>
  );
}
