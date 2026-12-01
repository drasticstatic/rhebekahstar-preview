import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import LocalTimes from "@/components/road/LocalTimes";
import Kept from "@/components/Kept";
import { offering } from "@/data/offering";
import { after, drives, notThis, rules, type Mark } from "@/data/session";
import { circles } from "@/data/circles";
import { openings } from "@/data/openings";
import { prayer } from "@/data/prayer";
import { about } from "@/data/about";
import { phrases, signOff } from "@/data/voice";
import { PREVIEW } from "@/util/face";
import { asset } from "@/util/base";

/*
 * The programme: the plain parts of the road. How a ride is offered, the
 * rules, when Rhebe drives, the hour after, the groups alongside, a prayer,
 * and a place kept for Rhebe's own words. They are words and one email link.
 * Nothing here needs a script, except the line that turns New Zealand's hours
 * into the visitor's own.
 *
 * Each part is a heading on the left and its words on the right, under a
 * stave (five hairlines), the way a concert programme sets out its movements.
 */

const clock = (hour: number) => `${hour % 12 === 0 ? 12 : hour % 12} ${hour < 12 ? "am" : "pm"}`;

function Part({
  id,
  heading,
  mark,
  children,
}: {
  id: string;
  heading: string;
  mark?: Mark;
  children: ReactNode;
}) {
  return (
    <section id={id} className="band" aria-labelledby={`${id}-h`}>
      <div className="shell">
        <div className="band-head">
          <h2 id={`${id}-h`} tabIndex={-1}>
            {heading}
          </h2>
          {mark?.it ? (
            <p className="hour-name instr">
              <i className="mark" lang="it">
                {mark.it}
              </i>
              <span className="gloss">{mark.en}</span>
            </p>
          ) : null}
        </div>
        <div className="band-body">{children}</div>
      </div>
    </section>
  );
}

/** `inPanel`: the copy that opens over a page. It carries another id, since the lookout's page has both. */
export function ThumbOut({ inPanel = false }: { inPanel?: boolean }) {
  const w = offering.write;
  const mail = w.address
    ? `mailto:${w.address}?subject=${encodeURIComponent(w.subject)}&body=${encodeURIComponent(w.body)}`
    : "";
  return (
    <Part id={inPanel ? "how-offering" : "offering"} heading={offering.heading}>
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

      <h3>{offering.wish.heading}</h3>
      <p>{offering.wish.lead}</p>
      <ul className="wish">
        {offering.wish.items.map((item) => (
          <li key={item.text}>
            {item.text}
            {item.kept ? <Kept>{item.kept}</Kept> : null}
          </li>
        ))}
      </ul>
      <p>{offering.wish.own}</p>
      {offering.wishList.href ? (
        <p>
          <a className="quiet-link" href={offering.wishList.href} rel="noopener noreferrer">
            {offering.wishList.label}
          </a>
        </p>
      ) : null}

      <div className="write">
        {mail ? (
          <>
            <a className="btn btn-main" href={mail}>
              {w.label}
            </a>
            <p className="aside instr">{w.note}</p>
          </>
        ) : (
          <>
            <p className="waiting">{w.waiting}</p>
            <Kept>{w.kept}</Kept>
          </>
        )}
      </div>
    </Part>
  );
}

export function Rules() {
  const intention = phrases.find((p) => p.key === "intention");
  return (
    <Part id="rules" heading={rules.heading}>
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

      <h3 id="not-this">{notThis.heading}</h3>
      <ul className="not-this">
        {notThis.lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p className="crisis">{notThis.crisis}</p>
    </Part>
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
    <Part id="drives" heading={drives.heading}>
      <p className="lead">{drives.lead}</p>
      <dl className="spaces">
        {drives.spaces.map((s) => (
          <div key={s.name}>
            <dt>{s.name}</dt>
            <dd>
              {clock(s.from)} to {clock(s.to)}
            </dd>
          </div>
        ))}
      </dl>
      {/* The same three spaces on a line of the day, midnight to midnight in New Zealand. The list above says it in words. */}
      <div className="dayline instr" aria-hidden="true">
        {drives.spaces.map((s) => (
          <i key={s.name} style={{ left: `${(s.from / 24) * 100}%`, width: `${((s.to - s.from) / 24) * 100}%` }} />
        ))}
        {drives.dayline.map((label, i) => (
          <span key={label + i} style={{ left: `${(i / (drives.dayline.length - 1)) * 100}%` }}>
            {label}
          </span>
        ))}
      </div>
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
        <>
          <p className="aside">{drives.none}</p>
          <Kept>{drives.keptOpenings}</Kept>
        </>
      )}
      <p>{drives.where}</p>
      <p>{drives.room}</p>
    </Part>
  );
}

export function After() {
  return (
    <Part id="after" heading={after.heading} mark={after.mark}>
      {after.parting.mi ? (
        <p>
          <span className="parting" lang="mi">
            {after.parting.mi}
          </span>
          <span className="gloss">{after.parting.en}</span>
        </p>
      ) : null}
      {after.paragraphs.map((p) => (
        <p key={p} className="lead">
          {p}
        </p>
      ))}
      <p>
        <Link className="quiet-link" href="/room/">
          {after.toRoom}
        </Link>
      </p>
    </Part>
  );
}

export function Circles() {
  return (
    <Part id="circles" heading={circles.heading}>
      <p className="lead">{circles.lead}</p>
      <ul className="circles">
        {circles.groups.map((g) => (
          <li key={g.name}>
            <span className="circle-name">{g.name}</span> <span className="instr">{g.where}</span>
          </li>
        ))}
      </ul>
      <p>{circles.wayIn}</p>
    </Part>
  );
}

export function Prayer() {
  if (!prayer.on) return null;
  return (
    <Part id="prayer" heading={prayer.heading}>
      <p>{prayer.lead}</p>
      <p className="prayer-title">{prayer.title}</p>
      <p className="prayer-lines">
        {prayer.lines.map((line, i) =>
          line ? <span key={line}>{line}</span> : <span key={`pause-${i}`} className="pause" aria-hidden="true" />,
        )}
        {prayer.amen ? <span className="amen">{prayer.amen}</span> : null}
      </p>
      <p className="aside">{prayer.credit}</p>
      <Kept>{prayer.kept}</Kept>
    </Part>
  );
}

/** About Rhebe. Empty until Rhebe writes it; on the preview it shows the places that are kept. */
export function About() {
  const has = about.words.length > 0 || about.pictures.length > 0;
  if (!has && !PREVIEW) return null;
  return (
    <Part id="about" heading={about.heading}>
      {about.words.map((p) => (
        <p key={p} className="lead">
          {p}
        </p>
      ))}
      {about.pictures.map((pic) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={pic.src} src={asset(pic.src)} alt={pic.alt} loading="lazy" />
      ))}
      <div className="kept-grid">
        {about.words.length === 0 ? <Kept>{about.kept.words}</Kept> : null}
        {about.pictures.length === 0 ? (
          <>
            <Kept>{about.kept.portrait}</Kept>
            <Kept>{about.kept.star}</Kept>
          </>
        ) : null}
        <Kept>{about.kept.note}</Kept>
      </div>
    </Part>
  );
}

export function SignOff() {
  return (
    <section className="sign-off" aria-label={signOff.label} data-beat="after">
      <div className="shell">
        <p className="sign-off-line">
          {signOff.lead}{" "}
          <span className="sign-off-run">
            {signOff.run.map((word, i) => (
              <Fragment key={word}>
                {i ? <wbr /> : null}
                {word}
              </Fragment>
            ))}
          </span>
          {/* The eight-point star from the car's bonnet. */}
          <svg className="sign-off-star" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 0l2.1 6.9L20.5 3.5l-3.4 6.4L24 12l-6.9 2.1 3.4 6.4-6.4-3.4L12 24l-2.1-6.9-6.4 3.4 3.4-6.4L0 12l6.9-2.1L3.5 3.5l6.4 3.4z" />
          </svg>
        </p>
      </div>
    </section>
  );
}
