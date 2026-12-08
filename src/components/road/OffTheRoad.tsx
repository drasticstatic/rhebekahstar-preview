import Link from "next/link";
import { PanelLink } from "@/components/chrome/Panel";
import { chrome } from "@/data/chrome";
import { site } from "@/data/site";

/**
 * Off the road: what a wrong address shows, and a place of its own that the
 * top bar and the list of places lead to (app/off-the-road). Nobody is left
 * lost here: the page says so, and sets out every way on.
 *
 * `wrong` is true when the address asked for does not exist. Then the page
 * says so. Someone who came on purpose is told what the place is instead.
 * Everything else is the same, so the place can be seen as a lost visitor
 * would see it.
 */
export default function OffTheRoad({ wrong }: { wrong: boolean }) {
  const words = chrome.offRoad;
  const ways = [{ href: "/", label: site.notFound.back, note: words.road, panel: undefined }, ...chrome.end.links];

  return (
    <section className="off-road" aria-labelledby="off-road-h" data-off-road={wrong ? "wrong" : "here"}>
      <div className="shell">
        <div className="col">
          <h1 id="off-road-h">{site.notFound.title}</h1>
          <p className="lead">{wrong ? site.notFound.line : words.onPurpose}</p>
          <p className="off-road-never">{words.never}</p>
          <ul className="onward">
            {ways.map((way) => (
              <li key={way.href}>
                {way.panel ? (
                  <PanelLink name={way.panel} href={way.href} className="onward-name">
                    {way.label}
                  </PanelLink>
                ) : (
                  <Link href={way.href} className="onward-name">
                    {way.label}
                  </Link>
                )}
                <span className="onward-note instr">{way.note}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
