import Link from "next/link";
import { PanelLink } from "@/components/chrome/Panel";
import { chrome } from "@/data/chrome";

/**
 * The road's end: the last stretch of the front page. In the scene the
 * camera lifts from the road to the sky through it, and the words come once
 * it has: the three places the road goes on to.
 */
export default function RoadsEnd() {
  const end = chrome.end;
  return (
    <section className="roads-end" aria-labelledby="roads-end-h" data-beat="roads-end">
      <div className="shell">
        <div className="col">
          <h2 id="roads-end-h" tabIndex={-1}>
            {end.heading}
          </h2>
          <p className="lead">{end.lead}</p>
          <ul className="onward">
            {end.links.map((l) => (
              <li key={l.href}>
                {l.panel ? (
                  <PanelLink name={l.panel} href={l.href} className="onward-name">
                    {l.label}
                  </PanelLink>
                ) : (
                  <Link href={l.href} className="onward-name">
                    {l.label}
                  </Link>
                )}
                <span className="onward-note instr">{l.note}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
