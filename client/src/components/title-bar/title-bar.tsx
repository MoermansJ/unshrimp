import type { TitleBarProps } from "./title-bar-props.ts";

export function TitleBar({ projectFolder }: TitleBarProps) {
  return (
    <header className="title-bar">
      <h1>unshrimp</h1>
      {projectFolder && (
        <span className="project-folder" title={projectFolder}>
          {projectFolder}
        </span>
      )}
    </header>
  );
}
