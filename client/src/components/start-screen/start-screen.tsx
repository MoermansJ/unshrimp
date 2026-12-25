import { useEffect, useRef, useState } from "react";
import { describeLastUsed } from "../../session/describe-last-used.ts";
import { MenuKeyScope } from "../menu/menu-key-scope.ts";
import { Menu } from "../menu/menu.tsx";
import { useMenuKeys } from "../menu/use-menu-keys.ts";
import type { StartScreenProps } from "./start-screen-props.ts";

export function StartScreen({ sessions, problem, onOpen }: StartScreenProps) {
  const [marked, setMarked] = useState(0);
  const [now] = useState(Date.now);
  const screenRef = useRef<HTMLDivElement>(null);
  const isFreshMarked = marked === 0;

  useMenuKeys({
    isActive: true,
    scope: MenuKeyScope.Everywhere,
    count: sessions.length + 1,
    marked,
    onMark: setMarked,
    onEnter: () => onOpen(sessions[marked - 1]?.id),
  });

  useEffect(() => {
    screenRef.current?.querySelector(".marked")?.scrollIntoView?.({ block: "nearest" });
  }, [marked]);

  return (
    <div className="start-screen" ref={screenRef}>
      {problem && (
        <div className="message-problem" role="alert">
          {problem}
        </div>
      )}
      <button
        className={`fresh-session ${isFreshMarked ? "marked" : ""}`}
        type="button"
        onClick={() => onOpen(undefined)}
      >
        <span className="menu-mark" aria-hidden="true">
          {isFreshMarked ? ">" : ""}
        </span>
        Start a fresh session
      </button>
      <h2 className="start-heading">Earlier sessions</h2>
      {sessions.length === 0 ? (
        <p className="start-empty">There are no earlier sessions in this project.</p>
      ) : (
        <Menu
          label="Earlier sessions"
          options={sessions.map(({ id, title, lastUsedAt }) => ({
            id,
            label: title,
            description: describeLastUsed(lastUsedAt, now),
          }))}
          marked={isFreshMarked ? undefined : marked - 1}
          onChoose={(index) => onOpen(sessions[index].id)}
        />
      )}
    </div>
  );
}
