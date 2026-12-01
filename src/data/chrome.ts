/*
 * The words on the top bar, in the panels that open over a page, and at the
 * foot of each page. They are the site's own voice, not Rhebe's, and wait for
 * Rhebe's read like everything else.
 */
export interface PageLink {
  href: string;
  label: string;
}

export const chrome: {
  confirmed: boolean;
  /** The pages, in the order the top bar shows them. The one being read is marked. */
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
  foot: { support: string; source: { label: string; preview: string; site: string } };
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
  foot: {
    support: "Support",
    source: {
      label: "Source on GitHub",
      preview: "https://github.com/drasticstatic/rhebekahstar-preview",
      site: "https://github.com/RhebekahStar/rhebekahstar.github.io",
    },
  },
};
