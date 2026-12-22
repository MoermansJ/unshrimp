import type { SidebarProps } from "./sidebar-props.ts";

export function Sidebar({ session }: SidebarProps) {
  return (
    <nav className="sidebar" aria-label="Sessions">
      <h2 className="sidebar-heading">Sessions</h2>
      <div className="session" aria-current="page">
        <div className="session-top">
          <span className="session-title" title={session.title}>
            {session.title}
          </span>
          <span className={`session-status ${session.status}`} role="status">
            {session.status}
          </span>
        </div>
        <div className="session-preview">{session.preview}</div>
      </div>
    </nav>
  );
}
