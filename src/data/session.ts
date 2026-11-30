/*
 * The ride: what a session is, hour by hour, its rules, and when Rhebe drives.
 *
 * Every line here came from one conversation (28 November 2026) and is written
 * about Rhebe, never as Rhebe. `confirmed: false` means Rhebe has not yet read
 * it. To change what the site says, change the words between the quote marks.
 */

export interface Words {
  confirmed: boolean;
}

/* The first screen. */
export const hero: Words & {
  /** A greeting in te reo Māori, in the site's own voice, with its plain meaning. Empty hides it. */
  greeting: { mi: string; en: string };
  title: string;
  lede: string;
  getIn: string;
  how: string;
  facts: string;
} = {
  confirmed: false,
  greeting: { mi: "Kia ora. Haere mai.", en: "Hello. Welcome." },
  title: "There's room in the car.",
  lede: "Hitchhiker offering sessions with Rhebe. Three hours on the road, a space held for you, and no need to fill it.",
  getIn: "Get in",
  how: "How a ride is offered",
  facts: "Three hours, on Zoom, in exchange for an offering.",
};

/**
 * A small italic mark beside a heading, as in a musical score, with its plain
 * meaning. The marks are the site's own, not Rhebe's words. An empty `it` hides one.
 */
export interface Mark {
  it: string;
  en: string;
}
export interface Hour {
  /** "Hour one". */
  name: string;
  mark: Mark;
  /** What the hour is, in a word or two. */
  title: string;
  /** Plain paragraphs. */
  paragraphs: string[];
}

/* Said by the page itself while a visitor waits on the first screen: the sky gives more to someone who stays. */
export const nightVision: Words & { stay: string; there: string } = {
  confirmed: false,
  stay: "Stay a while. Your eyes are getting used to the dark.",
  there: "There they are.",
};
export const ride: Words & {
  heading: string;
  lead: string;
  one: Hour;
  two: Hour & { fading: string; potency: string; hold: Mark };
  three: Hour & { ending: string; water: string; later: string };
} = {
  confirmed: false,
  heading: "Three hours, and the pace is yours.",
  lead: "Rhebe is there the whole way. What you say, when you stop, and where your attention goes are up to you.",

  one: {
    name: "Hour one",
    mark: { it: "parlando", en: "in a speaking way" },
    title: "Words",
    paragraphs: [
      "In the first ten minutes Rhebe may ask a few questions. Answer them as honestly as you can, and see where it goes.",
      "After that the road is yours. Most people take ten to thirty minutes to warm up, and then find the thing they came to say.",
    ],
  },

  two: {
    name: "Hour two",
    mark: { it: "tacet", en: "silent" },
    title: "The words run out",
    paragraphs: [],
    /* This paragraph loses its words, one at a time, as the page is scrolled. */
    fading:
      "Somewhere in the second hour there is nothing left to say. It is uncomfortable. The space had been full of words, and now they are used up. Nobody rushes to fill it. Rhebe stays, and says nothing.",
    potency: "Rhebe does not call it emptiness. It is a space that is full of potency.",
    /* Written over the long quiet stretch, under a fermata (the sign for "hold"). */
    hold: { it: "lunga", en: "held long" },
  },

  three: {
    name: "Hour three",
    mark: { it: "a tempo", en: "in time again" },
    title: "A path",
    paragraphs: [
      "What comes out of the quiet is yours, and it is different for everyone. It may be a memory that is ready to be let go. It may be the next thing to do once the ride is over.",
      "The words come back, and now they have a path to follow.",
    ],
    ending:
      "Ten minutes before the end, Rhebe tells you. At three hours Rhebe leaves. You can leave then too, or stay in the room for up to an hour.",
    water: "Then have a big glass of water.",
    later: "People often notice what a ride did a few days later, and sometimes see the whole of it only months on.",
  },
};

export interface Rule {
  title: string;
  text: string;
}

export const rules: Words & { heading: string; lead: string; three: Rule[]; kept: Rule[] } = {
  confirmed: false,
  heading: "Rules of the road",
  lead: "There are three, and they do not bend.",
  three: [
    {
      title: "Three hours.",
      text: "Rhebe arrives at the start and leaves at the end. You may stay in the room for up to an hour afterwards.",
    },
    {
      title: "Nothing thrown at Rhebe.",
      text: "A verbal attack on Rhebe, or projection aimed at Rhebe, ends the session at once. There is not another one.",
    },
    {
      title: "An exchange.",
      text: "An offering is made and accepted before a time is set.",
    },
  ],
  kept: [
    {
      title: "What is said stays in the room.",
      text: "Rhebe does not repeat it, and does not say who has been there.",
    },
    {
      title: "Bring an intention, if you have one.",
      text: "You do not have to share it. Leave expectations behind.",
    },
    {
      title: "Not often.",
      text: "Some people come back a second or a third time. Rhebe suggests no more than about three rides in a year.",
    },
  ],
};

/*
 * The hour after. From the call: Rhebe leaves at three hours and a guest may
 * stay "an hour", four hours at most. Christopher's understanding (Nov 29):
 * the room still holds the space once Rhebe has gone, and it is the guest's
 * until the guest feels ready to leave. Whether it is "up to" or "at least"
 * an hour is on the list of questions for Rhebe.
 */
export const after: Words & {
  heading: string;
  mark: Mark;
  /** What the one who leaves says to the one who stays, in te reo Māori. Empty hides it. */
  parting: { mi: string; en: string };
  paragraphs: string[];
  toRoom: string;
} = {
  confirmed: false,
  heading: "The hour after",
  mark: { it: "l.v.", en: "let it ring" },
  /* Left empty on purpose. "E noho rā" (stay well: said by the one who leaves to the one who stays) would fit,
     but it would be a word in Rhebe's mouth, so it is on the list of things to ask Rhebe. */
  parting: { mi: "", en: "" },
  paragraphs: [
    "At three hours Rhebe leaves. The room does not empty when Rhebe goes. It still holds what the three hours made.",
    "It is yours for up to an hour more. There is nothing to do in it. Stay until you feel ready to leave.",
  ],
  toRoom: "The Room on this site is kept the same way, for before a ride and after one",
};
/*
 * What a ride is not. Christopher asked for this on Nov 29; the wording is a
 * helper's and waits for Rhebe (and for anyone Rhebe asks for advice).
 */
export const notThis: Words & { heading: string; lines: string[]; crisis: string } = {
  confirmed: false,
  heading: "What a ride is not",
  lines: [
    "Rhebe is not a doctor, a therapist or a medical professional.",
    "A ride is not treatment, diagnosis or advice, and it does not take the place of any of them.",
    "Rhebe promises no result. What comes out of the quiet is yours.",
  ],
  crisis:
    "It is not a crisis service. In an emergency in Aotearoa New Zealand, call 111. To talk with a trained counsellor at any hour, call or text 1737. Both are free.",
};
export interface Space {
  name: string;
  /** Start and end, on the 24-hour clock, in New Zealand. */
  from: number;
  to: number;
}

export const drives: Words & {
  heading: string;
  lead: string;
  spaces: Space[];
  /** The time zone the spaces are kept in. */
  zone: string;
  zoneName: string;
  days: string;
  ahead: string;
  where: string;
  room: string;
  yours: string;
  none: string;
  thisWeek: string;
  /** The labels under the line of the day, left to right. */
  dayline: string[];
  /** Shown on the preview only. */
  keptOpenings: string;
} = {
  confirmed: false,
  heading: "When Rhebe drives",
  lead: "Three spaces in a day, kept in New Zealand time.",
  spaces: [
    { name: "Morning", from: 8, to: 11 },
    { name: "Afternoon", from: 14, to: 17 },
    { name: "Evening", from: 20, to: 23 },
  ],
  zone: "Pacific/Auckland",
  zoneName: "New Zealand",
  days: "No more than three days in a week, most often Tuesday to Thursday.",
  ahead: "The coming week's spaces go up the week before, and not earlier.",
  where: "Rides are on Zoom for now.",
  room: "The room is called Peacemakers, Peacekeepers and Rainbow Warriors Meeting.",
  /* {time} is filled in by the site with the visitor's own clock. */
  yours: "For you, that starts at {time}.",
  none: "No spaces are posted yet.",
  thisWeek: "Open this week",
  dayline: ["midnight", "6 am", "noon", "6 pm", "midnight"],
  keptOpenings: "The coming week's spaces go here, when Rhebe posts them.",
};
