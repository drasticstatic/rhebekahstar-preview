import Plane from "@/components/motion/Plane";
import CarStill from "@/components/hero/CarStill";
import HeroStage from "@/components/hero/HeroStage";
import GetIn from "@/components/hero/GetIn";
import OpenGlovebox from "@/components/hero/OpenGlovebox";
import NightVision from "@/components/hero/NightVision";
import { ARRIVES_FIRST } from "@/scene/load";
import { hero, nightVision } from "@/data/session";
import { dash } from "@/data/dash";
import { chrome } from "@/data/chrome";
import { PanelLink } from "@/components/chrome/Panel";
import { finds } from "@/data/finds";

/**
 * The pull-over: the first screen. The words keep to the upper left, where
 * the sky is darkest. The silver car is at rest low on the right, its rear
 * door open and its light lying across the road toward the button that says
 * "Get in".
 *
 * Where the scene in three.js runs, it draws the car, the land and the light
 * (src/scene). Everything drawn here (the three planes of land, the drawn car
 * and its light) is what a visitor sees first, and all that a device without
 * 3D, or a browser without scripts, ever needs.
 */

/*
 * Run as the page is read, before the first paint. A device that is about to
 * be given the scene keeps the drawn car off the road, so that the scene's
 * own car can arrive on an empty one (html[data-car="away"] in ride.css).
 * These are the tests the scene's stage makes (SceneStage), less the one for
 * WebGL, which costs too much to make here; the stage takes the mark off if
 * the scene is not coming. If nothing has said the road is there after twelve
 * seconds, the drawn car comes back by itself.
 */
const CAR_AWAY =
  'try{var d=document.documentElement,n=navigator;if(!(matchMedia("(prefers-reduced-motion: reduce)").matches||' +
  '(n.connection&&n.connection.saveData)||' +
  '(n.deviceMemory!==undefined&&n.deviceMemory<4))){d.dataset.car="away";' +
  'setTimeout(function(){if(d.dataset.road!=="3d")delete d.dataset.car},12000)}}catch(e){}';

export default function Hero() {
  return (
    <section id="top" className="hero" aria-labelledby="hero-title" data-beat="roadside">
      {ARRIVES_FIRST ? <script dangerouslySetInnerHTML={{ __html: CAR_AWAY }} /> : null}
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
          {hero.greeting.mi ? (
            <p className="greeting">
              <span lang="mi">{hero.greeting.mi}</span> <span className="gloss">{hero.greeting.en}</span>
            </p>
          ) : null}
          <h1 id="hero-title">{hero.title}</h1>
          <p className="lede">{hero.lede}</p>
          {/* The plain facts sit with the words, above the way in: lower down, the lamp's light lies on the road. */}
          <p className="hero-facts instr">{hero.facts}</p>
          <div className="hero-acts">
            <GetIn label={hero.getIn} />
            <PanelLink name="how" href={chrome.how.href} className="quiet-link">
              {hero.how}
            </PanelLink>
            {/* Set the ride before it starts. */}
            <OpenGlovebox label={dash.glovebox.set} hint={dash.glovebox.setHint} />
          </div>
        </div>

        <NightVision stay={nightVision.stay} there={nightVision.there} />

        <HeroStage wink={finds.wink}>
          <CarStill label={dash.carStill} />
        </HeroStage>
      </div>
    </section>
  );
}
