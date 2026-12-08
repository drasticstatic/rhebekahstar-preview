import type { Metadata } from "next";
import Holding from "@/components/Holding";
import OffTheRoad from "@/components/road/OffTheRoad";
import { site } from "@/data/site";
import { show } from "@/util/face";

export const metadata: Metadata = show ? { title: site.notFound.title } : {};

/*
 * A wrong address. Nobody is left lost: the page says where this is and sets
 * out every way on (components/road/OffTheRoad). The same page has an address
 * of its own, app/off-the-road, which the top bar leads to. While the site is
 * not ready it shows the holding page, like every other address.
 */
export default function NotFound() {
  if (!show) return <Holding />;
  return <OffTheRoad wrong />;
}
