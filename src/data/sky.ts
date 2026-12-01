/*
 * The sky: the stars, the figures they make, and the note for each.
 *
 * The positions are the stars' real ones (right ascension in hours and
 * declination in degrees, epoch J2000), so each figure has its true shape.
 * They are drawn as they stand over New Zealand, south at the top, which is
 * why Orion is upside down to a northern eye. The sky as a whole is an
 * imagined one: in the real sky Orion sets in the west as Scorpius rises in the east.
 *
 * The Hitchhiker is on no chart. Its stars are placed by hand.
 */

export interface Star {
  id: string;
  name?: string;
  /** Right ascension, hours. */
  ra: number;
  /** Declination, degrees. */
  dec: number;
  /** Brightness: smaller is brighter. */
  mag: number;
  /** A warm star (Betelgeuse, Antares) is drawn a little amber. */
  warm?: boolean;
}

export interface Figure {
  key: string;
  name: string;
  /** Its name in te reo Māori, and what that name means or covers. Optional. */
  mi?: { name: string; gloss: string };
  /** Which part of the sky it is drawn with: the two groups keep their own true spacing. */
  group: "summer" | "winter" | "road";
  stars: Star[];
  /** Pairs of star ids to join. */
  lines: [string, string][];
  /** The star the eye should go to, and that sounds first. */
  lead: string;
  note: string;
}

export const figures: Figure[] = [
  {
    key: "sirius",
    name: "Sirius",
    mi: { name: "Takurua", gloss: "the name for Sirius in te reo Māori. Star names can differ from iwi to iwi." },
    group: "summer",
    lead: "sirius",
    note: "Why so Sirius? It is the brightest star of the night, and low on the horizon it flickers through every colour. Rhebe calls it the star on the forehead.",
    stars: [
      { id: "sirius", name: "Sirius", ra: 6.7525, dec: -16.716, mag: -1.46 },
      { id: "mirzam", ra: 6.3783, dec: -17.956, mag: 1.98 },
      { id: "muliphein", ra: 7.0626, dec: -15.633, mag: 4.1 },
      { id: "omicron2", ra: 7.0504, dec: -23.833, mag: 3.02 },
      { id: "wezen", ra: 7.1399, dec: -26.393, mag: 1.84 },
      { id: "adhara", ra: 6.9771, dec: -28.972, mag: 1.5 },
      { id: "aludra", ra: 7.4016, dec: -29.303, mag: 2.45 },
      { id: "furud", ra: 6.3386, dec: -30.063, mag: 3.02 },
    ],
    lines: [
      ["sirius", "mirzam"],
      ["sirius", "muliphein"],
      ["sirius", "omicron2"],
      ["omicron2", "wezen"],
      ["wezen", "adhara"],
      ["wezen", "aludra"],
      ["adhara", "furud"],
    ],
  },
  {
    key: "orion",
    name: "Orion",
    mi: { name: "Tautoru", gloss: "the name in te reo Māori for the three stars of the belt." },
    group: "summer",
    lead: "alnilam",
    note: "From New Zealand the hunter stands on his head, and the belt and the sword make a pot. Find the three in a row and the rest follows.",
    stars: [
      { id: "betelgeuse", name: "Betelgeuse", ra: 5.9195, dec: 7.407, mag: 0.5, warm: true },
      { id: "rigel", name: "Rigel", ra: 5.2423, dec: -8.202, mag: 0.13 },
      { id: "bellatrix", ra: 5.4189, dec: 6.35, mag: 1.64 },
      { id: "mintaka", ra: 5.5334, dec: -0.299, mag: 2.23 },
      { id: "alnilam", ra: 5.6036, dec: -1.202, mag: 1.69 },
      { id: "alnitak", ra: 5.6793, dec: -1.943, mag: 1.77 },
      { id: "saiph", ra: 5.7959, dec: -9.67, mag: 2.09 },
      { id: "meissa", ra: 5.5856, dec: 9.934, mag: 3.33 },
      { id: "hatysa", ra: 5.5906, dec: -5.91, mag: 2.77 },
    ],
    lines: [
      ["betelgeuse", "bellatrix"],
      ["betelgeuse", "meissa"],
      ["bellatrix", "meissa"],
      ["betelgeuse", "alnitak"],
      ["bellatrix", "mintaka"],
      ["mintaka", "alnilam"],
      ["alnilam", "alnitak"],
      ["alnitak", "saiph"],
      ["mintaka", "rigel"],
      ["alnilam", "hatysa"],
    ],
  },
  {
    key: "scorpius",
    name: "Scorpius",
    group: "winter",
    lead: "antares",
    note: "A long hook of stars laid across the Milky Way, with red Antares at its heart. Follow it down to the two stars of the sting.",
    stars: [
      { id: "antares", name: "Antares", ra: 16.4901, dec: -26.432, mag: 1.06, warm: true },
      { id: "graffias", ra: 16.0906, dec: -19.806, mag: 2.56 },
      { id: "dschubba", ra: 16.0056, dec: -22.622, mag: 2.29 },
      { id: "pi-sco", ra: 15.9809, dec: -26.114, mag: 2.89 },
      { id: "sigma-sco", ra: 16.3531, dec: -25.593, mag: 2.9 },
      { id: "tau-sco", ra: 16.5981, dec: -28.216, mag: 2.82 },
      { id: "epsilon-sco", ra: 16.8361, dec: -34.293, mag: 2.29 },
      { id: "mu-sco", ra: 16.8645, dec: -38.047, mag: 3.0 },
      { id: "zeta-sco", ra: 16.9097, dec: -42.361, mag: 3.62 },
      { id: "eta-sco", ra: 17.2026, dec: -43.239, mag: 3.32 },
      { id: "sargas", ra: 17.622, dec: -42.998, mag: 1.86 },
      { id: "iota-sco", ra: 17.7931, dec: -40.127, mag: 2.99 },
      { id: "kappa-sco", ra: 17.7081, dec: -39.03, mag: 2.39 },
      { id: "shaula", ra: 17.5601, dec: -37.104, mag: 1.62 },
      { id: "lesath", ra: 17.5127, dec: -37.296, mag: 2.7 },
    ],
    lines: [
      ["graffias", "dschubba"],
      ["dschubba", "pi-sco"],
      ["dschubba", "sigma-sco"],
      ["sigma-sco", "antares"],
      ["antares", "tau-sco"],
      ["tau-sco", "epsilon-sco"],
      ["epsilon-sco", "mu-sco"],
      ["mu-sco", "zeta-sco"],
      ["zeta-sco", "eta-sco"],
      ["eta-sco", "sargas"],
      ["sargas", "iota-sco"],
      ["iota-sco", "kappa-sco"],
      ["kappa-sco", "shaula"],
      ["shaula", "lesath"],
    ],
  },
  {
    key: "sagittarius",
    name: "Sagittarius",
    group: "winter",
    lead: "nunki",
    note: "Eight stars that make a teapot, pouring into the brightest part of the Milky Way. As if someone had put the kettle on out here.",
    stars: [
      { id: "kaus-australis", ra: 18.4029, dec: -34.385, mag: 1.79 },
      { id: "kaus-media", ra: 18.3499, dec: -29.828, mag: 2.72 },
      { id: "kaus-borealis", ra: 18.4662, dec: -25.422, mag: 2.82 },
      { id: "alnasl", ra: 18.0968, dec: -30.424, mag: 2.98 },
      { id: "nunki", name: "Nunki", ra: 18.9211, dec: -26.297, mag: 2.05 },
      { id: "ascella", ra: 19.0435, dec: -29.88, mag: 2.6 },
      { id: "phi-sgr", ra: 18.7609, dec: -26.991, mag: 3.17 },
      { id: "tau-sgr", ra: 19.1157, dec: -27.67, mag: 3.32 },
    ],
    lines: [
      ["alnasl", "kaus-media"],
      ["alnasl", "kaus-australis"],
      ["kaus-australis", "kaus-media"],
      ["kaus-media", "kaus-borealis"],
      ["kaus-borealis", "phi-sgr"],
      ["kaus-media", "phi-sgr"],
      ["phi-sgr", "nunki"],
      ["nunki", "tau-sgr"],
      ["tau-sgr", "ascella"],
      ["ascella", "kaus-australis"],
      ["phi-sgr", "ascella"],
    ],
  },
  {
    /*
     * The Hitchhiker. For this one figure `ra` and `dec` are not sky positions:
     * they are a small drawing, across and up, in the figure's own units.
     */
    key: "hitchhiker",
    name: "The Hitchhiker",
    group: "road",
    lead: "thumb",
    note: "Not on any chart. This one is you.",
    stars: [
      { id: "head", ra: 0, dec: 1.0, mag: 2.4 },
      { id: "neck", ra: 0, dec: 0.7, mag: 3.6 },
      { id: "hip", ra: 0.02, dec: 0, mag: 3.2 },
      { id: "knee", ra: -0.2, dec: -0.5, mag: 4.0 },
      { id: "foot-a", ra: -0.26, dec: -1.0, mag: 3.0 },
      { id: "foot-b", ra: 0.24, dec: -1.0, mag: 3.2 },
      { id: "elbow", ra: 0.3, dec: 0.46, mag: 3.8 },
      { id: "hand", ra: 0.6, dec: 0.7, mag: 3.0 },
      { id: "thumb", ra: 0.68, dec: 0.96, mag: 1.9 },
    ],
    lines: [
      ["head", "neck"],
      ["neck", "hip"],
      ["hip", "knee"],
      ["knee", "foot-a"],
      ["hip", "foot-b"],
      ["neck", "elbow"],
      ["elbow", "hand"],
      ["hand", "thumb"],
    ],
  },
];

export const lookout: {
  confirmed: boolean;
  heading: string;
  lead: string;
  imagined: string;
  choose: string;
} = {
  confirmed: false,
  heading: "The lookout",
  lead: "This is the sky Rhebe described, with each figure in its true shape and standing the way it does over New Zealand.",
  imagined: "It is an imagined sky. Each figure is true, but in the real sky they stand far apart: Orion goes down in the west as Scorpius comes up in the east.",
  choose: "Choose a light",
};
