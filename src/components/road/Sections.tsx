import LocalTimes from "@/components/road/LocalTimes";
import { offering } from "@/data/offering";
import { drives, rules } from "@/data/session";
import { circles } from "@/data/circles";
import { openings } from "@/data/openings";
import { phrases, signOff } from "@/data/voice";

/*
 * The plain parts of the road: how a ride is offered, the rules, when Rhebe
 * drives, the groups alongside, and the sign-off. They are words and one
 * email link. Nothing here needs a script, except the line that turns New
 * Zealand's hours into the visitor's own.
 */

const clock = (hour: number) => `${hour % 12 === 0 ? 12 : hour % 12} ${hour < 12 ? "am" : "pm"}`;

export function ThumbOut() {
  const w = offering.write;
  const mail = w.address
    ? `mailto:${w.address}?subject=${encodeURIComponent(w.subject)}&body=${encodeURIComponent(w.body)}`
    : "";
  return (
    <section id="offering" className="band" aria-labelledby="offering-h">
      <div className="shell">
        <div className="col">
          <h2 id="offering-h">{offering.heading}</h2>
          <p className="lead">{offering.lead}</p>

          {/* A real order, so they are numbered. */}
          <ol className="steps">
            {offering.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>

          <h3>{offering.kindsHeading}</h3>
          <ul className="kinds">
            {offering.kinds.map((k) => (
              <li key={k}>{k}</li>
            ))}
          </ul>
          <p>{offering.money}</p>
          {offering.wishList.href ? (
            <p>
              <a className="quiet-link" href={offering.wishList.href} rel="noopener noreferrer">
                {offering.wishList.label}
              </a>
            </p>
          ) : (
            <p className="aside">{offering.wishListSoon}</p>
          )}

          <div className="write">
            {mail ? (
              <>
                <a className="btn btn-main" href={mail}>
                  {w.label}
                </a>
                <p className="aside instr">{w.note}</p>
              </>
            ) : (
              <p className="waiting instr">{w.waiting}</p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export function Rules() {
  const intention = phrases.find((p) => p.key === "intention");
  return (
    <section id="rules" className="band" aria-labelledby="rules-h">
      <div className="shell">
        <div className="col">
          <h2 id="rules-h">{rules.heading}</h2>
          <p className="lead">{rules.lead}</p>
          <ol className="rules">
            {rules.three.map((r) => (
              <li key={r.title}>
                <strong>{r.title}</strong> {r.text}
              </li>
            ))}
          </ol>
          <ul className="kept">
            {rules.kept.map((r) => (
              <li key={r.title}>
                <strong>{r.title}</strong> {r.text}
              </li>
            ))}
          </ul>
          {intention ? (
            <blockquote className="said">
              <p>{intention.text}</p>
            </blockquote>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export function Drives() {
  const day = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    return new Intl.DateTimeFormat("en-NZ", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(
      new Date(Date.UTC(y, m - 1, d)),
    );
  };
  return (
    <section id="drives" className="band" aria-labelledby="drives-h">
      <div className="shell">
        <div className="col">
          <h2 id="drives-h">{drives.heading}</h2>
          <p className="lead">{drives.lead}</p>
          <dl className="spaces instr">
            {drives.spaces.map((s) => (
              <div key={s.name}>
                <dt>{s.name}</dt>
                <dd>
                  {clock(s.from)} to {clock(s.to)}
                </dd>
              </div>
            ))}
          </dl>
          <LocalTimes zone={drives.zone} hours={drives.spaces.map((s) => s.from)} template={drives.yours} />
          <p>{drives.days}</p>
          <p>{drives.ahead}</p>

          <h3>{drives.thisWeek}</h3>
          {openings.length ? (
            <ul className="openings instr">
              {openings.map((o) => {
                const space = drives.spaces.find((s) => s.name === o.space);
                return (
                  <li key={`${o.date}-${o.space}`}>
                    {day(o.date)}, {o.space.toLowerCase()}
                    {space ? ` (${clock(space.from)} to ${clock(space.to)})` : ""}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="aside">{drives.none}</p>
          )}

          <p>{drives.where}</p>
          <p className="aside">{drives.room}</p>
        </div>
      </div>
    </section>
  );
}

export function Circles() {
  return (
    <section id="circles" className="band" aria-labelledby="circles-h">
      <div className="shell">
        <div className="col">
          <h2 id="circles-h">{circles.heading}</h2>
          <p className="lead">{circles.lead}</p>
          <ul className="circles">
            {circles.groups.map((g) => (
              <li key={g.name}>
                <span className="circle-name">{g.name}</span> <span className="instr">{g.where}</span>
              </li>
            ))}
          </ul>
          <p>{circles.wayIn}</p>
        </div>
      </div>
    </section>
  );
}

export function SignOff() {
  return (
    <section className="band sign-off" aria-label="Rhebe's sign-off">
      <div className="shell">
        <p className="sign-off-line">{signOff.text}</p>
      </div>
    </section>
  );
}
