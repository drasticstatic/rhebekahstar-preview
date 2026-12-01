import { site } from "@/data/site";

/*
 * Which face of the site this build shows. Read on the server side only (it
 * imports the words), and read here and nowhere else, so every page agrees.
 *
 *   teaser    ready is false and this is not the preview: every address shows the holding page
 *   preview   built with NEXT_PUBLIC_PREVIEW=1: the whole ride, under the ribbon, never listed by search engines
 *   the site  ready is true: the whole ride
 */
export const PREVIEW = process.env.NEXT_PUBLIC_PREVIEW === "1";

/** True when the whole ride is shown. */
export const show = site.ready || PREVIEW;

/** Search engines may list the site only when the owner says so, and never the preview. */
export const listed = site.indexable && !PREVIEW;
