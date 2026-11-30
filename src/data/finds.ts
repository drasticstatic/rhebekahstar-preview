/*
 * The small hidden things. Each has one switch: change true to false and it
 * is gone from the site.
 */
export const finds: {
  /** Typing the word "sirius" makes the star flash its whole spectrum. */
  sirius: boolean;
  /** A visitor who stays still for a while is joined by a small robin. */
  robin: boolean;
  /** Up up down down left right left right B A: the rainbow off its lead for ten seconds. */
  rainbowKeys: boolean;
  /** Pressing the star on the car's bonnet makes the lamps wink. */
  wink: boolean;
  /** Joining the Hitchhiker's stars in order makes the car's door light answer. */
  hitchhiker: boolean;
  /** Typing the word "water" fills a glass. */
  water: boolean;
  /** How long a visitor must be still before the robin comes, in seconds. */
  robinAfter: number;
  words: {
    sirius: string;
    robin: string;
    rainbow: string;
    wink: string;
    hitchhiker: string;
    water: string;
  };
} = {
  sirius: true,
  robin: true,
  rainbowKeys: true,
  wink: true,
  hitchhiker: true,
  water: true,
  robinAfter: 45,
  /* Read aloud to screen readers when a find happens. Short on purpose. */
  words: {
    sirius: "Why so Sirius?",
    robin: "A small robin has come to sit with you.",
    rainbow: "Rainbow Warriors.",
    wink: "The lamps wink.",
    hitchhiker: "The car has seen you.",
    water: "A big glass of water.",
  },
};
