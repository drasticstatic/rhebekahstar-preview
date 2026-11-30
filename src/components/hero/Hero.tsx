import Plane from "@/components/motion/Plane";
import CarStill from "@/components/hero/CarStill";
import HeroStage from "@/components/hero/HeroStage";
import GetIn from "@/components/hero/GetIn";
import { hero } from "@/data/session";
import { dash } from "@/data/dash";
import { finds } from "@/data/finds";

/**
 * The pull-over: the first screen. The words on the left; on the right the
 * silver car at rest on the road under the sky, its rear door open and its
 * light lying across the road as far as the button that says "Get in".
 *
 * The land is three planes (far ridge, near ridge, the ground the car stands
 * on) so that it has distance in it when the page moves.
 */
export default function Hero() {
  return (
    <section id="top" className="hero" aria-labelledby="hero-title">
      <div className="hero-land" aria-hidden="true">
        <Plane pace={0.62} lean={10} className="ridge ridge-far">
          <svg viewBox="0 0 1440 220" preserveAspectRatio="none">
            <path d="M0 150 90 118 170 132 300 84 380 104 520 58 610 92 720 46 800 70 900 30 980 62 1090 20 1180 58 1290 36 1440 78V220H0Z" />
          </svg>
        </Plane>
        <Plane pace={0.78} lean={18} className="ridge ridge-near">
          <svg viewBox="0 0 1440 200" preserveAspectRatio="none">
            <path d="M0 120 140 92 260 110 420 70 540 96 700 58 820 84 960 50 1080 80 1220 56 1340 84 1440 66V200H0Z" />
          </svg>
        </Plane>
        <div className="hero-ground" />
      </div>

      <div className="hero-inner shell">
        <div className="hero-words">
          <h1 id="hero-title">{hero.title}</h1>
          <p className="lede">{hero.lede}</p>
          <div className="hero-acts">
            <GetIn label={hero.getIn} />
            <a href="#offering" className="quiet-link">
              {hero.how}
            </a>
          </div>
          <p className="hero-facts instr">{hero.facts}</p>
        </div>

        <HeroStage in3d={dash.in3d} carLabel={dash.carLabel} wink={finds.wink}>
          <CarStill label={dash.carStill} />
        </HeroStage>
      </div>
    </section>
  );
}
