/*
 * Where the site is served from. Empty at the root of an address; a folder
 * name on the preview. Safe to read in the browser: it carries no words.
 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** The address of a file in public/, with the folder in front when there is one. */
export const asset = (path: string) => `${BASE_PATH}${path}`;

/**
 * The address of a page of this site, for a plain link. next/link puts the
 * folder in front by itself; a plain <a> does not, so it asks here. An
 * address that leaves the site, or stays on the page, comes back as it was.
 */
export const page = (path: string) => (path.startsWith("/") && !path.startsWith("//") ? `${BASE_PATH}${path}` : path);
