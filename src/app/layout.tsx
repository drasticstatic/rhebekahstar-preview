import type { CSSProperties, ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import { Fraunces, Hanken_Grotesk } from "next/font/google";
import RideShell from "@/components/chrome/RideShell";
import { site } from "@/data/site";
import { hero } from "@/data/session";
import { listed, show } from "@/util/face";
import "./globals.css";
import "./ride.css";
import "./holding.css";

/* Both typefaces are downloaded once, when the site is built, and then served
   from this site itself. A visitor's browser never asks another server for them.
   Fraunces is the voice: soft-shouldered, warm. Hanken Grotesk is the car's instruments. */
const display = Fraunces({
  variable: "--font-display-face",
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["opsz", "SOFT", "WONK"],
  display: "swap",
});

const text = Hanken_Grotesk({
  variable: "--font-text-face",
  subsets: ["latin"],
  display: "swap",
});

/* The tab icon is one star, drawn from the page's own colours and written
   into the page itself, so it is not a file to fetch. */
const mark =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">` +
  `<rect width="32" height="32" rx="7" fill="${site.tone.deep}"/>` +
  `<path d="M16 3l2.2 10.8L29 16l-10.8 2.2L16 29l-2.2-10.8L3 16l10.8-2.2z" fill="${site.tone.onDarkSoft}"/></svg>`;

export const metadata: Metadata = {
  title: show ? { default: site.organisation, template: `%s | ${site.organisation}` } : site.organisation,
  description: show ? hero.lede : site.holding.title,
  /* Search engines: the switch is `indexable` in src/data/site.ts. The preview is never listed. */
  robots: listed ? { index: true, follow: true } : { index: false, follow: false },
  icons: { icon: [{ url: `data:image/svg+xml,${encodeURIComponent(mark)}`, type: "image/svg+xml" }] },
  referrer: "no-referrer",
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
