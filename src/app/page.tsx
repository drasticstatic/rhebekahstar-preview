import Holding from "@/components/Holding";
import Hero from "@/components/hero/Hero";
import Hours from "@/components/ride/Hours";
import Lookout from "@/components/sky/Lookout";
import { About, After, Circles, Drives, Prayer, Rules, SignOff, ThumbOut } from "@/components/road/Sections";
import { ride } from "@/data/session";
import { figures, lookout } from "@/data/sky";
import { phrases } from "@/data/voice";
import { finds } from "@/data/finds";
import { show } from "@/util/face";

/*
 * The front page: the road, top to bottom. While the site is not ready (and
 * this is not the preview) it shows the holding page, like every other address.
 *
 * The first half is the ride itself, over the sky: the roadside, getting in,
 * the three hours, the lookout. The second half is the programme, on a plain
 * ground to read from. The page closes on the sky again, with the sign-off.
 */
export default function HomePage() {
  if (!show) return <Holding />;

  const said = (key: string) => phrases.find((p) => p.key === key)?.text ?? "";

  return (
    <>
      <Hero />
      {/* Where the scene in three.js runs, this stretch is the camera going through the car's door. Otherwise it is not there. */}
      <div className="get-in-stretch" data-beat="getting-in" aria-hidden="true" />
      <Hours words={ride} breathe={said("breathe")} gems={said("gems")} />
      <Lookout
        heading={lookout.heading}
        lead={lookout.lead}
        imagined={lookout.imagined}
        choose={lookout.choose}
        lights={figures.map((f) => ({ key: f.key, name: f.name, note: f.note, mi: f.mi?.name, gloss: f.mi?.gloss }))}
        hitchhiker={finds.hitchhiker}
      />
      <div className="programme">
        <ThumbOut />
        <Rules />
        <Drives />
        <After />
        <Circles />
        <Prayer />
        <About />
      </div>
      <SignOff />
    </>
  );
}
