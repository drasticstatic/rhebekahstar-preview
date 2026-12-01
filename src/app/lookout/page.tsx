import type { Metadata } from "next";
import Holding from "@/components/Holding";
import Lookout from "@/components/sky/Lookout";
import { About, After, Circles, Drives, Prayer, Rules, SignOff, ThumbOut } from "@/components/road/Sections";
import { figures, lookout } from "@/data/sky";
import { finds } from "@/data/finds";
import { show } from "@/util/face";

export const metadata: Metadata = show ? { title: lookout.heading } : {};

/*
 * The lookout: the sky, with its figures to choose, and under it the
 * programme on a plain ground to read from: how a ride is offered, the rules,
 * when Rhebe drives, the hour after, the groups alongside, a prayer, and a
 * place kept for Rhebe's own words. The page closes on the sky again, with
 * the sign-off. While the site is not ready it shows the holding page.
 */
export default function LookoutPage() {
  if (!show) return <Holding />;

  return (
    <>
      <Lookout
        first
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
