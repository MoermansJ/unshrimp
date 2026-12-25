import { ExchangePartKind } from "../../conversation/exchange-part-kind.ts";
import { ExchangeStatus } from "../../conversation/exchange-status.ts";
import { CommandBlock } from "../command-block/command-block.tsx";
import type { TypedCommandProps } from "./typed-command-props.ts";

export function TypedCommand({ exchange, isShared, onStop }: TypedCommandProps) {
  const { id, status, parts } = exchange;
  const isInBackground = status === ExchangeStatus.Background;

  return (
    <article className={`exchange typed-command ${status}`} aria-busy={status === ExchangeStatus.Working}>
      {parts.map((part) =>
        part.kind === ExchangePartKind.Command ? (
          <CommandBlock key={part.commandId} part={part} startsOpen isInBackground={isInBackground}>
            <span>{isShared && !isInBackground ? "Shared with Claude" : "Claude gets this with your next prompt"}</span>
            {isInBackground && (
              <button className="small-button" type="button" onClick={() => onStop(id)}>
                Stop
              </button>
            )}
          </CommandBlock>
        ) : (
          part.kind === ExchangePartKind.Notice && (
            <div key={part.text} className="exchange-notice">
              {part.text}
            </div>
          )
        ),
      )}
    </article>
  );
}
