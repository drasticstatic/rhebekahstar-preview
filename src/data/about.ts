/*
 * About Rhebe.
 *
 * Nothing about Rhebe's life is on this site unless Rhebe wrote it. So this
 * part is empty, and on the preview it shows the places that are kept: for a
 * few words, for photographs, and for one held note. Fill `words` and the
 * part appears on the site itself.
 */
export const about: {
  heading: string;
  /** Rhebe's own words, one entry per paragraph. Empty until Rhebe writes them. */
  words: string[];
  /** Pictures: put the file in public/gallery/ and its name here, with words for someone who cannot see it. */
  pictures: { src: string; alt: string }[];
  /** Shown on the preview only: what each kept place is for. */
  kept: { words: string; portrait: string; star: string; note: string };
} = {
  heading: "Rhebe",
  words: [],
  pictures: [],
  kept: {
    words: "A few words about Rhebe, in Rhebe's own words.",
    portrait: "A photograph of Rhebe.",
    star: "A photograph of the star on Rhebe's forehead, if Rhebe would like it here.",
    note: "One held note, sung by Rhebe and recorded on a phone. The whole site tunes itself to it.",
  },
};
