import type { ReactNode } from "react";
import { HandHeart } from "lucide-react";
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
import TopBar from "@/components/chrome/TopBar";
import Panel, { PanelButton, PanelLink } from "@/components/chrome/Panel";
import GoTo from "@/components/chrome/GoTo";
import SupportWindow, { supportTitleId } from "@/components/chrome/SupportWindow";
import { ThumbOut } from "@/components/road/Sections";
import { lineage } from "@/data/lineage";
import Fermata from "@/components/Fermata";
import { site } from "@/data/site";
import { figures } from "@/data/sky";
import { dash } from "@/data/dash";
import { chrome } from "@/data/chrome";
import { support } from "@/data/support";
import { drives, rules, hero } from "@/data/session";
import { offering } from "@/data/offering";
import { finds } from "@/data/finds";
import { voice } from "@/data/voice";
import { prayer } from "@/data/prayer";
import { about } from "@/data/about";
import { PREVIEW } from "@/util/face";

/**
 * Everything that surrounds a page of the ride: the sky behind it, the bar
 * at the top, the panels that open over it, the foot of the page, the thin
 * strip that stays above the dashboard, and the dashboard along the bottom.
 * This part runs on the server side and hands words down as it goes; the
 * moving parts never read src/data themselves.
 */
export default function RideShell({ children }: { children: ReactNode }) {
  const [before, after = ""] = site.preview.line.split("{name}");
  const by = site.holding.gift.by;
  const jump = { bottom: chrome.panel.toBottom, top: chrome.panel.toTop };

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

  /* Every place there is to go: the pages, and the parts of them. A part that is not on its page is left out. Off the road comes last. */
  const hasAbout = PREVIEW || about.words.length > 0 || about.pictures.length > 0;
  const places = [
    { href: "/", label: dash.nav.road, page: true },
    { href: "/#ride", label: dash.nav.ride },
    { href: "/lookout/", label: dash.nav.lookout, page: true },
    { href: "/lookout/#offering", label: dash.nav.offering },
    { href: "/lookout/#rules", label: dash.nav.rules },
    { href: "/lookout/#drives", label: dash.nav.drives },
    { href: "/lookout/#after", label: dash.nav.after },
    { href: "/lookout/#circles", label: dash.nav.circles },
    ...(prayer.on ? [{ href: "/lookout/#prayer", label: dash.nav.prayer }] : []),
    ...(hasAbout ? [{ href: "/lookout/#about", label: dash.nav.about }] : []),
    { href: "/room/", label: dash.nav.room, page: true },
    { href: chrome.offRoad.href, label: chrome.offRoad.label, page: true },
  ];

  const source = PREVIEW ? chrome.foot.source.preview : chrome.foot.source.site;

  return (
    <>
      <SkyStage figures={figures} label={dash.skyLabel} />
      <SceneStage sky={skyInput} />
      <Pulse />
      <Stardust />
      <Sound rootHz={voice.rootHz} note={voice.note} />

      <TopBar
        brand={
          <>
            <Fermata label={dash.fermata} />
            {site.organisation}
          </>
        }
        pagesLabel={site.ui.menu}
        pages={[...chrome.pages, { href: chrome.offRoad.href, label: chrome.offRoad.label }]}
        how={chrome.how}
        preview={PREVIEW ? chrome.preview.badge : null}
        menu={chrome.menu.open}
        mirror={chrome.mirror}
      />

      <main id="main" className="ride-main flex flex-1 flex-col">
        {/* Without scripts the preview's panel cannot be opened, so its one line is said here. */}
        {PREVIEW ? (
          <noscript>
            <p className="noscript-note shell instr">
              {before}
              {by.name}
              {after}
            </p>
          </noscript>
        ) : null}
        {children}
      </main>

      <footer className="ride-foot instr">
        <div className="ride-foot-row shell">
          <p className="ride-foot-name">
            <Fermata />
            {site.organisation}
          </p>
          <div className="ride-foot-links">
            {site.footer ? <span>{site.footer}</span> : null}
            <SupportAndSource source={source} />
          </div>
        </div>
      </footer>

      {/* The strip that stays: support and the source, in reach on every page without scrolling to its foot. */}
      <div className="foot-strip instr" role="group" aria-label={chrome.foot.stays}>
        <div className="foot-strip-row shell">
          <SupportAndSource source={source} />
        </div>
      </div>

      <RoadLine />
      <Dashboard words={dash} zone={drives.zone} />
      <Glovebox words={dash} facts={facts} places={places} jump={jump} />

      {/* How a ride is offered: the same words as on the lookout's page, opened over whichever page this is. */}
      <Panel name="how" labelledBy="how-offering-h" className="panel-how" close={chrome.panel.close} jump={jump}>
        <p className="panel-kicker instr">{chrome.how.label}</p>
        <ThumbOut inPanel />
      </Panel>

      {PREVIEW ? (
        <Panel name="preview" labelledBy="preview-title" className="panel-preview" close={chrome.panel.close} jump={jump}>
          <h2 id="preview-title">{chrome.preview.title}</h2>
          <p className="panel-lead">
            {before}
            <a href={by.href} rel="noopener noreferrer">
              {by.name}
            </a>
            {after}
          </p>
          <TimeMachine
            title={lineage.title}
            lead={lineage.lead}
            here={lineage.here}
            later={lineage.later}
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
        </Panel>
      ) : null}

      {support.on ? (
        <Panel name="support" labelledBy={supportTitleId} className="panel-support" close={chrome.panel.close} jump={jump}>
          <SupportWindow />
        </Panel>
      ) : null}

      {/* The list of places to go: the / key, the mirror, and the menu on a phone. */}
      <Panel name="goto" labelledBy="goto-title" className="panel-goto" close={chrome.panel.close} jump={jump}>
        <h2 id="goto-title">{chrome.goTo.title}</h2>
        <p className="panel-lead goto-hint">{chrome.goTo.hint}</p>
        <GoTo name="goto" places={places} none={chrome.goTo.none} />
        <div className="goto-more">
          <PanelLink name="how" href={chrome.how.href} className="quiet-link">
            {chrome.how.label}
          </PanelLink>
          {support.on ? (
            <PanelButton name="support" className="quiet-link">
              {chrome.foot.support}
            </PanelButton>
          ) : null}
          {PREVIEW ? (
            <PanelButton name="preview" className="quiet-link">
              {chrome.preview.title}
            </PanelButton>
          ) : null}
        </div>
      </Panel>

      <Finds switches={finds} />
    </>
  );
}

/** Support, which opens the window of ways to give, and the way to the source. At the foot of a page, and on the strip that stays. */
function SupportAndSource({ source }: { source: string }) {
  return (
    <>
      {support.on ? (
        <PanelButton name="support" className="foot-link">
          <HandHeart aria-hidden="true" />
          {chrome.foot.support}
        </PanelButton>
      ) : null}
      <a className="foot-link" href={source} rel="noopener noreferrer">
        <svg className="gh-mark" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
        </svg>
        {chrome.foot.source.label}
      </a>
    </>
  );
}

function clock(hour: number) {
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h} ${hour < 12 ? "am" : "pm"}`;
}
