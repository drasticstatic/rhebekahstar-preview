/*
 * The words on the top bar, in the panels that open over a page, at the foot
 * of each page, on the strip that stays above the dashboard, and on the page a
 * wrong address lands on. They are the site's own voice, not Rhebe's, and
 * wait for Rhebe's read like everything else.
 */
export interface PageLink {
  href: string;
  label: string;
}

export const chrome: {
  confirmed: boolean;
  /** The pages, in the order the top bar shows them. The one being read is marked. `offRoad`, below, comes after them. */
  pages: PageLink[];
  /** "How a ride is offered" opens as a panel. Without scripts the link goes to the same words on the lookout's page. */
  how: PageLink;
  menu: { open: string; title: string };
  /** The badge on the preview, and the panel it opens. */
  preview: { badge: string; title: string };
  panel: { close: string; toBottom: string; toTop: string };
  /** The list that the / key opens. */
  goTo: { title: string; hint: string; none: string };
  /**
   * On the road, once the reader has got in, the top bar draws back into a small rear-view mirror that says which
   * stretch this is. `at` is the part of the page whose top begins the stretch.
   */
  mirror: { label: string; stretches: { at: string; label: string }[] };
  /** The end of the front page. */
  end: { heading: string; lead: string; links: (PageLink & { note: string; panel?: "how" })[] };
  /**
   * Off the road: the page a wrong address lands on. Nobody is left lost there, so it is also a place of its own,
   * with its own address, in the top bar and in the list of places. Its heading and its first line for a wrong
   * address are `notFound` in site.ts.
   */
  offRoad: PageLink & {
    /** Said in place of "Nothing is at this address" to someone who came here on purpose. */
    onPurpose: string;
    /** Said to everyone, above the ways on. */
    never: string;
    /** The note under the first way on, the road itself. The other ways on are the road's end's own (`end.links`). */
    road: string;
  };
  /** Support and the source. Both are at the foot of every page, and on the thin strip that stays above the dashboard. */
  foot: { support: string; source: { label: string; preview: string; site: string }; stays: string };
} = {
  confirmed: false,
  pages: [
    { href: "/", label: "The road" },
    { href: "/lookout/", label: "The lookout" },
    { href: "/room/", label: "The Room" },
  ],
  how: { href: "/lookout/#offering", label: "How a ride is offered" },
  menu: { open: "Menu", title: "Where to" },
  preview: { badge: "Preview", title: "A preview" },
  panel: { close: "Close", toBottom: "Jump to the bottom", toTop: "Back to the top" },
  goTo: {
    title: "Go to",
    hint: "Type a few letters, or use the arrow keys. Enter goes there.",
    none: "Nothing by that name.",
  },
  mirror: {
    label: "Where you are on the road. Press to go somewhere else.",
    stretches: [
      { at: ".hero", label: "The roadside" },
      { at: ".scene-one", label: "Hour one" },
      { at: ".scene-two", label: "Hour two" },
      { at: ".scene-three", label: "Hour three" },
      { at: ".roads-end", label: "The road's end" },
    ],
  },
  end: {
    heading: "The road goes on from here.",
    lead: "Three more places, whenever you like.",
    links: [
      { href: "/lookout/", label: "The lookout", note: "The sky over the road and the figures in it. Under it, the rules of the road and when Rhebe drives." },
      { href: "/lookout/#offering", label: "How a ride is offered", note: "Thumb out: what an offering can be, and what happens after a yes.", panel: "how" },
      { href: "/room/", label: "The Room", note: "A quiet page to sit in, before a ride or after one." },
    ],
  },
  offRoad: {
    href: "/off-the-road/",
    label: "Off the road",
    onPurpose: "This is where a wrong address lands. The car will come back round.",
    never: "You are never lost here. These are the ways on.",
    road: "The ride itself, from the roadside to the road's end.",
  },
  foot: {
    support: "Support",
    source: {
      label: "Source on GitHub",
      preview: "https://github.com/drasticstatic/rhebekahstar-preview",
      site: "https://github.com/RhebekahStar/rhebekahstar.github.io",
    },
    /* The name of the strip, for someone who cannot see it. */
    stays: "Support, and the source",
  },
};
