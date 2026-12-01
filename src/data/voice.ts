/*
 * Voice: Rhebe's own phrases, the sign-off, and the note the whole site is
 * tuned to.
 *
 * Nothing here is a recording of Rhebe, and nothing imitates one.
 */

/* Phrases Rhebe said on the call, shown as quotations. Each waits for Rhebe's yes. */
export const phrases: { key: "breathe" | "gems" | "intention"; text: string; confirmed: boolean }[] = [
  { key: "breathe", text: "It's as though you let the space breathe.", confirmed: false },
  { key: "gems", text: "That's where the gems are dug out.", confirmed: false },
  { key: "intention", text: "Expectations are left behind, and all there is is your own intention.", confirmed: false },
];

/*
 * The line Rhebe signs off with, in Rhebe's own words and spelling, as written on 1 December 2026. The second part
 * is one run of words with no spaces; it is kept in pieces only so a narrow screen may break it between them.
 * Rhebe wrote small pictures after it, the last an eight-point star: the site ends the line with its own star.
 * As the site's sign-off it waits for Rhebe's yes.
 */
export const signOff: { lead: string; run: string[]; label: string; confirmed: boolean } = {
  lead: "Sending you",
  run: ["Much", "Music", "Magick", "LOVE", "Blessings"],
  label: "Rhebe's sign-off",
  confirmed: false,
};

export const voice: {
  /**
   * The one note everything is tuned from, in hertz. Every star, every figure
   * and the held tone are worked out from this number. 146.83 is the D below
   * middle C.
   */
  rootHz: number;
  /**
   * Rhebe's own note. When Rhebe records one held note, put the file in
   * public/voice/ and its name here (for example "/voice/rhebe.m4a"). The
   * Room then plays it as the held tone, finds its pitch, and retunes the
   * whole sky around it. Empty means the site makes its own tone.
   */
  note: string;
  /**
   * Sing to the sky: a visitor may let the page hear a hum, and the sky
   * answers in harmony. The sound is heard on the page only. Nothing is
   * recorded, kept or sent. Change to false and the button is gone.
   * (The holding page has a hum of its own, with its own switch in site.ts.)
   */
  singToTheSky: boolean;
  sing: {
    name: string;
    ask: string;
    listening: string;
    promise: string;
    stop: string;
    refused: string;
    /** {note} is filled in with the name of the note being sung. */
    heard: string;
  };
} = {
  rootHz: 146.83,
  note: "",
  singToTheSky: true,
  sing: {
    name: "Sing to the sky",
    ask: "Hum or sing one note",
    listening: "Listening. Hold a note and the sky will answer.",
    promise: "The microphone is heard on this page only. Nothing is recorded, kept or sent.",
    stop: "Stop listening",
    refused: "The microphone is not available here, and that is fine.",
    heard: "You are singing {note}.",
  },
};
