import Hum from "@/components/voice/Hum";
import Fermata from "@/components/Fermata";
import { site } from "@/data/site";

/**
 * The holding page: what every address shows while `ready` is false in
 * src/data/site.ts. A night road under the sky, and two lamps far down it,
 * coming slowly nearer. It says a ride is on its way, who set the place up,
 * and that nothing on it speaks for the person it is kept for.
 *
 * It is drawn in the stylesheet alone (holding.css): no canvas, no 3D, and
 * none of the ride's words. The one thing with a script is the hum, and that
 * has its own switch in src/data/site.ts.
 */
export default function Holding() {
  const { title, lines, gift, seeIt, hum } = site.holding;
  const [before, after = ""] = gift.line.split("{name}");

  return (
    <div className="holding">
      <div className="holding-sky" aria-hidden="true">
        <span className="holding-stars holding-stars-far" />
        <span className="holding-stars holding-stars-near" />
        <span className="holding-way" />
        <span className="holding-sirius" />
        <span className="holding-ridge" />
        <span className="holding-road" />
        <span className="holding-lamps">
          <i />
          <i />
        </span>
      </div>

      <div className="holding-words">
        <p className="holding-name">
          <Fermata />
          {site.organisation}
        </p>
        <h1>{title}</h1>
        <div className="holding-lines">
          {lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>

        <div className="holding-acts">
          {site.previewUrl ? (
            <a className="btn btn-main" href={site.previewUrl} rel="noopener noreferrer">
              {seeIt}
            </a>
          ) : null}
          {hum.on ? <Hum words={hum} rootHz={hum.rootHz} /> : null}
        </div>

        <p className="holding-gift instr">
          {before}
          <a href={gift.by.href} rel="noopener noreferrer">
            {gift.by.name}
          </a>
          {after}
        </p>
      </div>
    </div>
  );
}
