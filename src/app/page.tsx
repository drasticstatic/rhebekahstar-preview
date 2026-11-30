import Holding from "@/components/Holding";
import Hero from "@/components/hero/Hero";
import Hours from "@/components/ride/Hours";
import Lookout from "@/components/sky/Lookout";
import { Circles, Drives, Rules, SignOff, ThumbOut } from "@/components/road/Sections";
import { ride } from "@/data/session";
import { figures, lookout } from "@/data/sky";
import { phrases } from "@/data/voice";
import { finds } from "@/data/finds";
import { show } from "@/util/face";

/*
 * The front page: the road, top to bottom. While the site is not ready (and
 * this is not the preview) it shows the holding page, like every other address.
 */
export default function HomePage() {
  if (!show) return <Holding />;

  const said = (key: string) => phrases.find((p) => p.key === key)?.text ?? "";

  return (
    <>
      <Hero />
      <Hours words={ride} breathe={said("breathe")} gems={said("gems")} />
      <Lookout
        heading={lookout.heading}
        lead={lookout.lead}
        imagined={lookout.imagined}
        choose={lookout.choose}
        lights={figures.map((f) => ({ key: f.key, name: f.name, note: f.note }))}
        hitchhiker={finds.hitchhiker}
      />
      <ThumbOut />
      <Rules />
      <Drives />
      <Circles />
      <SignOff />
    </>
  );
}
