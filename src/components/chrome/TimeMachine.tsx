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
 * The time machine: the list of every version of this place, oldest first,
 * each kept as it was. It is shown in the preview's panel. The words and the
 * addresses arrive as props from the server side.
 */
export default function TimeMachine({
  title,
  lead,
  here,
  later,
  stops,
}: {
  title: string;
  lead: string;
  here: string;
  later: string;
  stops: Stop[];
}) {
  return (
    <section className="time-machine" aria-labelledby="time-machine-title">
      <h3 id="time-machine-title">{title}</h3>
      <p className="time-machine-lead">{lead}</p>
      <ol>
        {stops.map((s) => (
          <li key={s.id} data-now={s.now ? "" : undefined} data-later={s.open ? undefined : ""}>
            <span className="stop-name">{s.open && !s.now && s.href ? <a href={s.href}>{s.label}</a> : s.label}</span>
            <span className="stop-note">{s.note}</span>
            <span className="stop-when">{s.now ? `${here}. ${s.when}` : s.open ? s.when : later}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
