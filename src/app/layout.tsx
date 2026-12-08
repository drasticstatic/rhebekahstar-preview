import type { CSSProperties, ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import { Sorts_Mill_Goudy, Ysabeau_Office } from "next/font/google";
import RideShell from "@/components/chrome/RideShell";
import { site } from "@/data/site";
import { hero } from "@/data/session";
import { PREVIEW, listed, show } from "@/util/face";
import "./globals.css";
import "./ride.css";
import "./holding.css";

/* Both typefaces are downloaded once, when the site is built, and then served
   from this site itself. A visitor's browser never asks another server for them.
   Sorts Mill Goudy is the voice: a revival of Goudy Old Style of 1915, warm and
   a little uneven. Ysabeau Office is the car's instruments and the facts. */
const display = Sorts_Mill_Goudy({
  variable: "--font-display-face",
  subsets: ["latin", "latin-ext"],
  weight: "400",
  style: ["normal", "italic"],
  display: "swap",
});

const text = Ysabeau_Office({
  variable: "--font-text-face",
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
  display: "swap",
});

/* The tab icon is a fermata, the sign for "hold", drawn from the page's own
   colours and written into the page itself, so it is not a file to fetch. */
const mark =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">` +
  `<rect width="32" height="32" rx="3" fill="${site.tone.deep}"/>` +
  `<path d="M4 23C4 13.6 9.2 7 16 7s12 6.6 12 16h-2.2C25.8 15.6 21.6 10.6 16 10.6S6.2 15.6 6.2 23z" fill="${site.tone.onDark}"/>` +
  `<circle cx="16" cy="21" r="2.6" fill="${site.tone.onDark}"/></svg>`;

/* The picture a link to this site shows when it is shared. It has to be named in full, so it reads the address
   this face is served at. The holding page names none. */
const home = PREVIEW ? site.previewUrl : site.ownUrl;
const card = show && home ? `${home}${site.card.file}` : "";

export const metadata: Metadata = {
  title: show ? { default: site.organisation, template: `%s | ${site.organisation}` } : site.organisation,
  description: show ? hero.lede : site.holding.title,
  /* Search engines: the switch is `indexable` in src/data/site.ts. The preview is never listed. */
  robots: listed ? { index: true, follow: true } : { index: false, follow: false },
  icons: { icon: [{ url: `data:image/svg+xml,${encodeURIComponent(mark)}`, type: "image/svg+xml" }] },
  referrer: "no-referrer",
  ...(card
    ? {
        openGraph: {
          type: "website",
          title: site.organisation,
          description: hero.lede,
          url: home,
          images: [{ url: card, width: 1200, height: 630, alt: site.card.alt }],
        },
        twitter: { card: "summary_large_image", title: site.organisation, description: hero.lede, images: [card] },
      }
    : {}),
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "dark light",
};

/* The colour family, handed to the stylesheet as six values. */
const tone = {
  "--tone-primary": site.tone.primary,
  "--tone-deep": site.tone.deep,
  "--tone-mid": site.tone.mid,
  "--tone-tint": site.tone.tint,
  "--tone-on-dark": site.tone.onDark,
  "--tone-on-dark-soft": site.tone.onDarkSoft,
} as CSSProperties;

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html
      lang={site.language}
      className={`${display.variable} ${text.variable} antialiased`}
      style={tone}
      data-first={site.firstScheme}
      data-face={show ? "ride" : "holding"}
    >
      <body className="relative flex min-h-svh flex-col text-ink">
        <a href="#main" className="skip-link">
          {site.ui.skip}
        </a>
        {show ? (
          <RideShell>{children}</RideShell>
        ) : (
          <main id="main" className="flex flex-1 flex-col">
            {children}
          </main>
        )}
      </body>
    </html>
  );
}
