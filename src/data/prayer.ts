/*
 * A prayer.
 *
 * On the call Rhebe had not decided between the prayer attributed to St
 * Francis of Assisi and one Rhebe wrote, or whether to keep "Amen". On Nov 29
 * Christopher asked for the St Francis prayer to stand here, with Amen in
 * brackets, so Rhebe can see how a prayer sits on the page. The choice is
 * Rhebe's. `on: false` takes the whole part off the site.
 */
export const prayer: {
  confirmed: boolean;
  on: boolean;
  heading: string;
  lead: string;
  title: string;
  credit: string;
  /** One entry per line of the prayer. An empty entry is a pause between its two halves. */
  lines: string[];
  amen: string;
  /** Shown on the preview only. */
  kept: string;
} = {
  confirmed: false,
  on: true,
  heading: "A prayer",
  lead: "Rhebe is choosing between this prayer and one of Rhebe's own. This one stands here for now.",
  title: "The Peace Prayer",
  credit: "Long attributed to St Francis of Assisi. It was first printed in France in 1912, and nobody knows who wrote it.",
  lines: [
    "Lord, make me an instrument of your peace:",
    "where there is hatred, let me sow love;",
    "where there is injury, pardon;",
    "where there is doubt, faith;",
    "where there is despair, hope;",
    "where there is darkness, light;",
    "where there is sadness, joy.",
    "",
    "O divine Master, grant that I may not so much seek",
    "to be consoled as to console,",
    "to be understood as to understand,",
    "to be loved as to love.",
    "",
    "For it is in giving that we receive,",
    "it is in pardoning that we are pardoned,",
    "and it is in dying that we are born to eternal life.",
  ],
  amen: "(Amen)",
  kept: "Rhebe's own prayer goes here, if Rhebe chooses it.",
};
