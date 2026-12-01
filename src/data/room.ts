/*
 * The Room: the words on the quiet page.
 *
 * The breath is 4-7-8: in for four, held for seven, out for eight. The page
 * keeps the pace and says nothing about what it will do for anyone.
 */
export const room: {
  confirmed: boolean;
  nav: string;
  title: string;
  lead: string;
  notLive: string;
  arrive: { name: string; text: string };
  sit: { name: string; text: string; lengths: { label: string; minutes: number }[] };
  stay: { name: string; text: string; minutes: number };
  breath: { in: string; hold: string; out: string };
  begin: string;
  stop: string;
  /** {minutes} is filled in by the site. */
  held: string;
  water: string;
  back: string;
  kept: string;
} = {
  confirmed: false,
  nav: "The Room",
  title: "The room",
  lead: "This room is kept the way Rhebe keeps one: quiet, and yours.",
  notLive: "Nobody is on the other side of this page. It is a place to arrive before a ride, and to stay a while after one.",

  arrive: {
    name: "Arrive",
    text: "Before a ride. If you have an intention, hold it. You do not need to write it down or tell anyone.",
  },
  sit: {
    name: "Sit",
    text: "The light breathes in for four, holds for seven, and lets go for eight. Follow it, or don't.",
    lengths: [
      { label: "Five minutes", minutes: 5 },
      { label: "Twenty minutes", minutes: 20 },
      { label: "No clock", minutes: 0 },
    ],
  },
  stay: {
    name: "Stay a while",
    text: "After a ride. Rhebe leaves at three hours, and the room stays open for up to one more.",
    minutes: 60,
  },

  breath: { in: "In", hold: "Hold", out: "Out" },
  begin: "Begin",
  stop: "Leave the room as it is",
  held: "The room has been held for {minutes}.",
  water: "Have a big glass of water.",
  back: "Back to the road",
  kept: "Kept for Rhebe's note.",
};
