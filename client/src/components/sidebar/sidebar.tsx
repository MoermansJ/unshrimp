import type { SidebarProps } from "./sidebar-props.ts";

export function Sidebar({ session }: SidebarProps) {
  const statusClass = session.status.replace(" ", "-");

  return (
    <nav className="sidebar" aria-label="Sessions">
      <h2 className="sidebar-heading">Sessions</h2>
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
    </nav>
  );
}
