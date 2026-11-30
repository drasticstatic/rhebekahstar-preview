import type { ReactNode } from "react";
import Link from "next/link";
import SkyStage from "@/components/sky/SkyStage";
import SceneStage from "@/components/scene/SceneStage";
import { toSkyInput } from "@/scene/world/skyInput";
import Pulse from "@/components/motion/Pulse";
import Dashboard from "@/components/chrome/Dashboard";
import Glovebox from "@/components/chrome/Glovebox";
import Finds from "@/components/chrome/Finds";
import Stardust from "@/components/sky/Stardust";
import Sound from "@/components/chrome/Sound";
import RoadLine from "@/components/chrome/RoadLine";
import TimeMachine from "@/components/chrome/TimeMachine";
import { lineage } from "@/data/lineage";
import Fermata from "@/components/Fermata";
import { site } from "@/data/site";
import { figures } from "@/data/sky";
import { dash } from "@/data/dash";
import { room } from "@/data/room";
import { drives, rules, hero } from "@/data/session";
import { offering } from "@/data/offering";
import { finds } from "@/data/finds";
import { voice } from "@/data/voice";
import { prayer } from "@/data/prayer";
import { about } from "@/data/about";
import { PREVIEW } from "@/util/face";

/**
 * Everything that surrounds a page of the ride: the sky behind it, the name
 * at the top, the ribbon on the preview, and the dashboard along the bottom.
 * This part runs on the server side and hands words down as it goes; the
 * moving parts never read src/data themselves.
 */
export default function RideShell({ children }: { children: ReactNode }) {
  const [before, after = ""] = site.preview.line.split("{name}");
  const by = site.holding.gift.by;

  /* The short version, for the glovebox: the same facts as the page, in one list. */
  const facts = [
    hero.facts,
    ...rules.three.map((r) => `${r.title} ${r.text}`),
    drives.lead + " " + drives.spaces.map((s) => `${s.name} ${clock(s.from)} to ${clock(s.to)}`).join(", ") + ".",
    drives.ahead,
    offering.steps[0],
  ];

  /* The star map, as shapes only, for the scene in three.js. The words stay here. */
  const skyInput = toSkyInput(figures);

  /* Parts of the programme that are not on the page, so the glovebox does not point at them. */
  const absent = [
    ...(prayer.on ? [] : ["/#prayer"]),
    ...(PREVIEW || about.words.length > 0 || about.pictures.length > 0 ? [] : ["/#about"]),
  ];

  return (
    <>
      <SkyStage figures={figures} label={dash.skyLabel} />
      <SceneStage sky={skyInput} />
      <Pulse />
      <Stardust />
      <Sound rootHz={voice.rootHz} note={voice.note} />

      {PREVIEW ? (
        <div className="preview-ribbon instr">
          <p>
            {before}
            <a href={by.href} rel="noopener noreferrer">
              {by.name}
            </a>
            {after}
          </p>
          {/* The list is a dialog, and a dialog cannot sit inside a paragraph. */}
          <TimeMachine
            button={lineage.button}
            title={lineage.title}
            lead={lineage.lead}
            here={lineage.here}
            later={lineage.later}
            close={lineage.close}
            stops={lineage.stops.map((s) => ({
              id: s.id,
              label: s.label,
              note: s.note,
              when: s.when,
              /* An earlier version lives under the preview's own address, whatever folder this build is served from. */
              href: s.open && !s.now && site.previewUrl ? `${site.previewUrl}${s.path}` : "",
              now: !!s.now,
              open: s.open,
            }))}
          />
        </div>
      ) : null}

      <header className="ride-header shell">
        <Link href="/" className="ride-name">
          <Fermata label={dash.fermata} />
          {site.organisation}
        </Link>
        <nav aria-label={site.ui.menu} className="instr">
          <Link href="/room/" className="ride-nav-link">
            {room.nav}
          </Link>
        </nav>
      </header>

      <main id="main" className="ride-main flex flex-1 flex-col">
        {children}
      </main>

      <footer className="ride-footer shell instr">
        <p>{site.footer}</p>
      </footer>

      <RoadLine />
      <Dashboard words={dash} zone={drives.zone} />
      <Glovebox words={dash} facts={facts} absent={absent} />
      <Finds switches={finds} />
    </>
  );
}

function clock(hour: number) {
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h} ${hour < 12 ? "am" : "pm"}`;
}
