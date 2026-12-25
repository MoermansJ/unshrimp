import { ViewSwitch } from "../view-switch/view-switch.tsx";
import type { SidebarProps } from "./sidebar-props.ts";

export function Sidebar({ view, session, onView, onNewSession }: SidebarProps) {
  const statusClass = session?.status.replace(" ", "-");

  return (
    <nav className="sidebar" aria-label="Sessions">
      <ViewSwitch view={view} onChoose={onView} />
      <div className="sidebar-top">
        <h2 className="sidebar-heading">Sessions</h2>
        {session && (
          <button className="new-session" type="button" aria-label="New session" title="New session" onClick={onNewSession}>
            +
          </button>
        )}
      </div>
      {session ? (
        <div className={`session ${statusClass}`} aria-current="page">
          <div className="session-top">
            <span className="session-title" title={session.title}>
              {session.title}
            </span>
            <span className={`session-status ${statusClass}`} role="status">
              {session.status}
            </span>
          </div>
          <div className="session-preview">{session.preview}</div>
        </div>
      ) : (
        <p className="sidebar-empty">No session is open.</p>
      )}
    </nav>
  );
}
