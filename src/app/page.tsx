import Holding from "@/components/Holding";
import Hero from "@/components/hero/Hero";
import Hours from "@/components/ride/Hours";
import RoadsEnd from "@/components/road/RoadsEnd";
import { SignOff } from "@/components/road/Sections";
import { ride } from "@/data/session";
import { phrases } from "@/data/voice";
import { show } from "@/util/face";

/*
 * The front page: the road. While the site is not ready (and this is not the
 * preview) it shows the holding page, like every other address.
 *
 * It is the ride itself and nothing else: the roadside, getting in, the three
 * hours, and the road's end, where the page says where it goes on to. It
 * closes on the sky, with the sign-off. The lookout and the programme have a
 * page of their own (app/lookout).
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
      <RoadsEnd />
      <SignOff />
    </>
  );
}
