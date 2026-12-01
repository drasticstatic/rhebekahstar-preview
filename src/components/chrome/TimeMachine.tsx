"use client";
import { useEffect, useRef, useState } from "react";

interface Stop {
  id: string;
  label: string;
  note: string;
  when: string;
  /** The whole address, or "" for a stop that cannot be opened. */
  href: string;
  now: boolean;
  open: boolean;
}

/**
 * The time machine: a quiet button in the preview's ribbon that opens the
 * list of every version of this place, oldest first, each kept as it was.
 * The words and the addresses arrive as props from the server side.
 */
export default function TimeMachine({
  button,
  title,
  lead,
  here,
  later,
  close,
  stops,
}: {
  button: string;
  title: string;
  lead: string;
  here: string;
  later: string;
  close: string;
  stops: Stop[];
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <>
      <button type="button" className="time-machine-open" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {button}
      </button>
      <dialog
        ref={box}
        className="time-machine instr"
        aria-labelledby="time-machine-title"
        onClose={() => setOpen(false)}
        onClick={(e) => {
          if (e.target === e.currentTarget) setOpen(false);
        }}
      >
        <div className="time-machine-inner">
          <h2 id="time-machine-title">{title}</h2>
          <p className="time-machine-lead">{lead}</p>
          <ol>
            {stops.map((s) => (
              <li key={s.id} data-now={s.now ? "" : undefined} data-later={s.open ? undefined : ""}>
                <span className="stop-name">
                  {s.open && !s.now && s.href ? (
                    <a href={s.href}>{s.label}</a>
                  ) : (
                    s.label
                  )}
                </span>
                <span className="stop-note">{s.note}</span>
                <span className="stop-when">{s.now ? `${here}. ${s.when}` : s.open ? s.when : later}</span>
              </li>
            ))}
          </ol>
          <button type="button" className="btn btn-quiet" onClick={() => setOpen(false)}>
            {close}
          </button>
        </div>
      </dialog>
    </>
  );
}
