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
export const hero: Words & { title: string; lede: string; getIn: string; how: string; facts: string } = {
  confirmed: false,
  title: "There's room in the car.",
  lede: "Hitchhiker offering sessions with Rhebe. Three hours on the road, a space held for you, and no need to fill it.",
  getIn: "Get in",
  how: "How a ride is offered",
  facts: "Three hours, on Zoom, in exchange for an offering.",
};

export interface Hour {
  /** "Hour one". */
  name: string;
  /** What the hour is, in a word or two. */
  title: string;
  /** Plain paragraphs. */
  paragraphs: string[];
}

export const ride: Words & {
  heading: string;
  lead: string;
  one: Hour;
  two: Hour & { fading: string; potency: string };
  three: Hour & { ending: string; water: string; later: string };
} = {
  confirmed: false,
  heading: "Three hours, and the pace is yours.",
  lead: "Rhebe is there the whole way. What you say, when you stop, and where your attention goes are up to you.",

  one: {
    name: "Hour one",
    title: "Words",
    paragraphs: [
      "In the first ten minutes Rhebe may ask a few questions. Answer them as honestly as you can, and see where it goes.",
      "After that the road is yours. Most people take ten to thirty minutes to warm up, and then find the thing they came to say.",
    ],
  },

  two: {
    name: "Hour two",
    title: "The words run out",
    paragraphs: [],
    /* This paragraph loses its words, one at a time, as the page is scrolled. */
    fading:
      "Somewhere in the second hour there is nothing left to say. It is uncomfortable. The space had been full of words, and now they are used up. Nobody rushes to fill it. Rhebe stays, and says nothing.",
    potency: "Rhebe does not call it emptiness. It is a space that is full of potency.",
  },

  three: {
    name: "Hour three",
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
};
