import { useEffect, useRef } from "react";
import type { LeaveDialogProps } from "./leave-dialog-props.ts";

export function LeaveDialog({ onStay, onLeave }: LeaveDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => dialogRef.current?.showModal(), []);

  return (
    <dialog className="leave-dialog" ref={dialogRef} aria-labelledby="leave-title" onClose={onStay}>
      <h2 id="leave-title">Leave this session?</h2>
      <p>
        Something is still running or waiting for you. If you leave, everything that is running stops, an open request is
        declined and queued input is dropped.
      </p>
      <div className="request-buttons">
        <button className="request-button approve" type="button" autoFocus onClick={onStay}>
          Stay
        </button>
        <button className="request-button" type="button" onClick={onLeave}>
          Stop everything and leave
        </button>
      </div>
    </dialog>
  );
}
