import Fermata from "@/components/Fermata";
import { dash } from "@/data/dash";
import { PREVIEW } from "@/util/face";

/**
 * A place kept for Rhebe to fill: a dashed box with the sign for "hold" and
 * one line saying what goes there. It shows on the preview only. On the site
 * itself an empty place is simply not there.
 */
export default function Kept({ children }: { children: string }) {
  if (!PREVIEW) return null;
  return (
    <p className="kept-slot">
      <Fermata />
      <span>
        <b>{dash.kept}.</b> {children}
      </span>
    </p>
  );
}
