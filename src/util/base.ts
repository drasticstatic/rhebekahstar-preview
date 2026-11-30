/*
 * Where the site is served from. Empty at the root of an address; a folder
 * name on the preview. Safe to read in the browser: it carries no words.
 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** The address of a file in public/, with the folder in front when there is one. */
export const asset = (path: string) => `${BASE_PATH}${path}`;
