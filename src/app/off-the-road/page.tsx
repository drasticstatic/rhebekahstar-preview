import type { Metadata } from "next";
import Holding from "@/components/Holding";
import OffTheRoad from "@/components/road/OffTheRoad";
import { chrome } from "@/data/chrome";
import { show } from "@/util/face";

/* It is a page about having no page, so search engines are asked to leave it out, whatever the rest of the site says. */
export const metadata: Metadata = show ? { title: chrome.offRoad.label, robots: { index: false, follow: true } } : {};

/*
 * Off the road, come to on purpose: the same page a wrong address shows
 * (app/not-found.tsx), at an address of its own, so that the top bar and the
 * list of places can lead to it. While the site is not ready it shows the
 * holding page, like every other address.
 */
export default function OffTheRoadPage() {
  if (!show) return <Holding />;
  return <OffTheRoad wrong={false} />;
}
