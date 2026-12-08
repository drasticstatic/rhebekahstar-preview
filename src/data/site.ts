/*
 * Every word and every setting of this site lives in this folder (src/data).
 * To change what the site says, change the text between the quote marks below
 * and save. Nothing else needs touching.
 *
 *   site.ts     the name, the colours, the holding page, and the switches
 *               (ready, indexable, supportAddress, the first scheme)
 *   session.ts  the ride: the three hours, the rules, when Rhebe drives
 *   offering.ts how a ride is offered, and the way to write to Rhebe
 *   sky.ts      the stars, their figures and the note for each
 *   circles.ts  the groups that travel alongside
 *   room.ts     the words in the Room
 *   voice.ts    the sign-off, the quoted phrases, the root note and the listening switch
 *   openings.ts the coming week's spaces (empty until Rhebe posts them)
 *   finds.ts    the small hidden things, one switch each
 *   dash.ts     the words on the dashboard and in the glovebox
 *   chrome.ts   the words on the top bar, in the panels and at the foot of a page
 *   support.ts  the support window: the ways of giving Rhebe named
 *   work.ts     the list of work (empty until someone fills it)
 *   gallery.ts  the list of pictures (empty until someone fills it)
 *
 * Lines marked `confirmed: false` came from one conversation and wait for
 * Rhebe to read them. Changing one to true changes nothing a visitor sees; it
 * is the record that Rhebe has said yes to those words.
 *
 * The about, offer and links lists below each hold an example line that starts
 * with two slashes (//). A line that starts with // is a note and does not show
 * on the site. To use an example, remove the two slashes at its start, then
 * change the words between the quote marks.
 */

export interface SiteLink {
  /** The words people read, for example "Write to me". */
  label: string;
  /** Where the link goes: a web address, or a mailto: address. */
  href: string;
  /** Optional: one short line under the link. */
  note?: string;
}

export interface Offer {
  title: string;
  text: string;
}

export interface Tone {
  /** The four shades of this home's colour family: an inky night blue and the paper of first light. No purple. */
  primary: string;
  deep: string;
  mid: string;
  tint: string;
  /** The two lighter shades used when a device is in dark mode. */
  onDark: string;
  onDarkSoft: string;
}

export interface Site {
  name: string;
  organisation: string;
  language: string;
  tagline: string;
  about: string[];
  offer: Offer[];
  links: SiteLink[];
  tone: Tone;
  /** Which scheme a visitor meets first: "night" always, or "device" to follow the device's own light or dark setting. */
  firstScheme: "night" | "device";
  indexable: boolean;
  ready: boolean;
  /** The preview's own address, linked from the holding page. Empty hides the link. */
  previewUrl: string;
  /** The web address the whole site is served at once `ready` is true. Only the picture for link previews reads it. */
  ownUrl: string;
  /** The picture a link to the site shows when it is shared, and the words that describe it. */
  card: { file: string; alt: string };
  supportAddress: string;
  supportNetwork: string;
  supportNote: string;
  labels: {
    about: string;
    work: string;
    gallery: string;
    offer: string;
    contact: string;
    support: string;
    empty: string;
  };
  holding: {
    title: string;
    lines: string[];
    /** The words on the link to the preview. */
    seeIt: string;
    /**
     * The hum: a visitor may let the page hear a hummed note, and the sky
     * answers. `on: false` takes it off the page. `rootHz` is the note the
     * answer is tuned from (the same number as in voice.ts).
     */
    hum: { on: boolean; rootHz: number; ask: string; listening: string; promise: string; stop: string; refused: string };
    /** Who set the place up. {name} in the line is filled with a link to `by`. */
    gift: { line: string; by: { name: string; href: string } };
  };
  /** The ribbon across the top of the preview. {name} is filled with a link to holding.gift.by. */
  preview: { line: string };
  notFound: { title: string; line: string; back: string };
  footer: string;
  ui: {
    skip: string;
    menu: string;
    seeIt: string;
    openPicture: string;
    pictureCount: string;
    closePicture: string;
    previousPicture: string;
    nextPicture: string;
    ownAddress: string;
    network: string;
    copyAddress: string;
    addressCopied: string;
    supportHow: string;
  };
}

export const site: Site = {
  /* Who the site speaks for, and the organisation that holds it. */
  name: "Rhebe",
  organisation: "RhebekahStar",
  language: "en-NZ",

  /* One line under the name. Empty until its owner writes it. */
  tagline: "",

  /* The about section: one entry per paragraph. Remove the two slashes to use the example. */
  about: [
    // "A first paragraph, in the owner's own words.",
  ],

  /* What is offered: a short title and a sentence or two for each. Remove the two slashes to use the example. */
  offer: [
    // { title: "A thing on offer", text: "What it is, said plainly." },
  ],

  /* The contact page is these links and nothing else. There is no form. Remove the two slashes to use the example. */
  links: [
    // { label: "A place to find me", href: "https://example.org/", note: "Optional: one short line." },
  ],

  /* The colour family. The whole site is drawn from these six values. */
  tone: {
    primary: "#1f2a55", // ink-blue: the main action at daybreak
    deep: "#04050b", // the night sky's darkest
    mid: "#3b4a7a", // the sky near the horizon
    tint: "#f4eee3", // paper at first light, and starlight on the night
    onDark: "#f4b96e", // lamp amber: the light in the car
    onDarkSoft: "#f9dcae", // lamp light at its edge
  },

  /*
   * The two schemes, Night and Daybreak, are both drawn from the six values
   * above. "night" shows the night sky first to everyone, which is the sky
   * Rhebe described. "device" lets a device set to light open on Daybreak.
   * Either way a visitor can change it from the dashboard.
   */
  firstScheme: "night",

  /* false = search engines are told not to list the site. Change to true when it should be found. */
  indexable: false,

  /* false = every address shows the one quiet holding page. Change to true to show the real sections. */
  ready: false,

  /* Where the preview lives. The holding page links to it. Leave empty ("") to hide the link. */
  previewUrl: "https://drasticstatic.github.io/rhebekahstar-preview/",

  /* The web address of the whole site, once it is shown. A link preview has to name its picture in full. */
  ownUrl: "https://rhebekahstar.github.io/",

  /*
   * The picture a link shows when it is shared: the first screen, drawn. It is made by scripts/make-og.mjs and kept
   * in public/og/. The holding page names no picture: it would say more than the page does.
   */
  card: { file: "og/the-road.jpg", alt: "A long silver car at night, its rear door open and lit from inside, under the Milky Way." },

  /*
   * The owner's own wallet address, and the network it is on. The support panel
   * appears only when both are filled in, so nobody sends to the wrong network.
   * While either one is empty, the panel is not on the site at all.
   */
  supportAddress: "",
  supportNetwork: "",
  /* Optional: one plain line of the owner's own, shown above the address. */
  supportNote: "",

  /* The headings of the sections, and the words in the menu. */
  labels: {
    about: "About",
    work: "Work",
    gallery: "Gallery",
    offer: "What I offer",
    contact: "Contact",
    support: "Support",
    /* Shown on a page that has nothing on it yet. */
    empty: "Nothing is here yet.",
  },

  /* The holding page, shown while ready is false. */
  holding: {
    title: "A ride is on its way.",
    lines: [
      "A place is being kept here for Rhebe.",
      "There will be a silver car, a night road, and room for silence.",
    ],
    seeIt: "See it being built",
    /*
     * The hum. The microphone is heard on the page only: nothing is recorded,
     * kept or sent. Change `on` to false and it is gone from the holding page.
     */
    hum: {
      on: true,
      rootHz: 146.83,
      ask: "Hum a note",
      listening: "Listening. Hum, and the sky will answer.",
      promise: "The microphone is heard on this page only. Nothing is recorded, kept or sent.",
      stop: "Stop listening",
      refused: "The microphone is not available here, and that is fine.",
    },
    /* Leave {name} as it is: the site puts the link there. */
    gift: {
      line: "{name}, a friend, set this place up as a gift. Nothing here speaks for Rhebe yet, and Rhebe decides what stays.",
      by: { name: "Christopher W", href: "https://github.com/drasticstatic" },
    },
  },

  /* The ribbon across the top of the preview. Leave {name} as it is: the site puts the link there. */
  preview: {
    line: "A preview. {name}, a friend, set this up as a gift. The words are a draft from one conversation, and Rhebe decides what stays.",
  },

  /*
   * The page shown for an address that does not exist. `back` is the first of the ways on that the page sets out.
   * The rest of its words, and its name in the top bar, are `offRoad` in chrome.ts.
   */
  notFound: {
    title: "You have wandered off the road.",
    line: "Nothing is at this address. The car will come back round.",
    back: "Back to the road",
  },

  /* A line at the foot of every page of the ride, if one is wanted. Empty: there is none. (The holding page has its own words.) */
  footer: "",

  /*
   * The small words on buttons and for screen readers. They rarely need changing.
   * In pictureCount, {n} and {total} are filled in by the site: leave them as they are.
   */
  ui: {
    skip: "Skip to the page",
    menu: "Pages",
    seeIt: "See it",
    openPicture: "Open the picture",
    pictureCount: "Picture {n} of {total}",
    closePicture: "Close the picture",
    previousPicture: "Previous picture",
    nextPicture: "Next picture",
    ownAddress: "My own address",
    network: "Network",
    copyAddress: "Copy address",
    addressCopied: "Address copied",
    /* The plain note under the address. It says what the panel does and does not do. */
    supportHow:
      "To send something, paste this address into your own wallet. This page does not connect to a wallet, hold anything or take a payment. Read the address back before you send, because a transfer cannot be undone.",
  },
};
