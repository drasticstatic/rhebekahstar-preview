/*
 * The words on the dashboard (the strip along the bottom of the page) and in
 * the glovebox (the panel with every switch in it).
 */
export const dash: {
  label: string;
  sky: { label: string; night: string; daybreak: string };
  /** Shown on the preview only, on every place kept for Rhebe to fill. */
  kept: string;
  /** What the sign beside the name is, for someone who cannot see it. */
  fermata: string;
  /** The line down the side of the page that shows how far along the road the reader is. */
  roadLine: string;
  lights: { label: string; down: string; dipped: string; full: string; downHint: string; dippedHint: string; fullHint: string };
  sound: { label: string; on: string; off: string };
  /** {day} and {time} are filled in by the site. */
  clock: string;
  glovebox: {
    open: string;
    /** On the first screen, beside "Get in". */
    set: string;
    setHint: string;
    close: string;
    title: string;
    lead: string;
    facts: string;
    switches: string;
    motion: string;
    trail: string;
    names: string;
    rainbow: string;
    rainbowHint: string;
    jump: string;
    keys: string;
    keyList: { key: string; does: string }[];
  };
  nav: {
    road: string;
    ride: string;
    lookout: string;
    offering: string;
    rules: string;
    drives: string;
    circles: string;
    after: string;
    prayer: string;
    about: string;
    room: string;
  };
  /** The road: the scene in three.js with its movement (3D), or the drawing, which keeps still (2D). */
  road: { label: string; in3d: string; in2d: string; hint3d: string; hint2d: string; coming: string };
  skyLabel: string;
  carLabel: string;
  carStill: string;
} = {
  label: "The dashboard",
  sky: { label: "Sky", night: "Night", daybreak: "Daybreak" },
  kept: "Kept for Rhebe",
  fermata: "A fermata: the musical sign for hold.",
  roadLine: "How far along the road you are",
  lights: {
    label: "Lights",
    down: "Down",
    dipped: "Dipped",
    full: "Full beam",
    downHint: "Quiet the mind: the sky and the words, and nothing else moving but the breath.",
    dippedHint: "The ride as it is.",
    fullHint: "Everything at once.",
  },
  sound: { label: "Sound", on: "On", off: "Off" },
  clock: "{day}, {time} in New Zealand",

  glovebox: {
    open: "Open the glovebox",
    set: "Set the ride",
    setHint: "Open the glovebox: the sky, the lights, the sound, the road and Rainbow Warriors.",
    close: "Close the glovebox",
    title: "The glovebox",
    lead: "Set the ride before you get in, and bring an intention with you. It is yours, and need not be shared.",
    facts: "The short version",
    switches: "Switches",
    motion: "Depth and movement",
    trail: "Stardust behind the pointer",
    names: "Names beside the bright stars",
    rainbow: "Rainbow Warriors",
    rainbowHint: "The spectrum, off its lead.",
    jump: "Go to",
    keys: "Keys",
    keyList: [
      { key: "L", does: "lights: down, dipped, full beam" },
      { key: "K", does: "sky: night or daybreak" },
      { key: "M", does: "sound on or off" },
      { key: "D", does: "the road: 3D or 2D" },
      { key: "G", does: "the glovebox" },
      { key: "H", does: "the Room, where the hold is" },
      { key: "/", does: "go to a part of the page" },
    ],
  },

  nav: {
    road: "The road",
    ride: "The ride",
    lookout: "The lookout",
    offering: "Thumb out",
    rules: "Rules of the road",
    drives: "When Rhebe drives",
    circles: "Fellow travellers",
    after: "The hour after",
    prayer: "A prayer",
    about: "Rhebe",
    room: "The Room",
  },

  road: {
    label: "Road",
    in3d: "3D",
    in2d: "2D",
    hint3d: "The road in three dimensions, with the car driving up. Press for the drawn road, which keeps still.",
    hint2d: "The drawn road, which keeps still. Press for the road in three dimensions.",
    coming: "The road is on its way",
  },
  skyLabel: "A night sky with the Milky Way, Scorpius, Sagittarius, Orion and Sirius.",
  carLabel: "A long silver car at rest on the road, its rear door open and warm light coming out. Drag to look round it on full beam.",
  carStill: "A long silver car at rest on a night road, its rear door open and warm light spilling onto the road.",
};
