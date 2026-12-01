"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { glovebox, openPanel, panel } from "@/stores/dash";
import type { PageLink } from "@/data/chrome";
import { page } from "@/util/base";

/**
 * The top bar: the name, the pages (the one being read is marked), the way
 * to "How a ride is offered", and on the preview a badge that says so. It
 * stays at the top of the screen on every page.
 *
 * On the road it does one more thing. Once the reader has got in, the bar
 * draws back and a small rear-view mirror hangs in its place, saying which
 * stretch of the ride this is, with a light for each stretch. Pressing the
 * mirror opens the list of places to go. Back at the roadside the bar returns.
 *
 * The words arrive as props from the server side.
 */
export default function TopBar({
  brand,
  pagesLabel,
  pages,
  how,
  preview,
  menu,
  mirror,
}: {
  brand: ReactNode;
  pagesLabel: string;
  pages: PageLink[];
  how: PageLink;
  /** The badge's word, on the preview only. */
  preview: string | null;
  menu: string;
  mirror: { label: string; stretches: { at: string; label: string }[] };
}) {
  const path = usePathname();
  const here = path.endsWith("/") ? path : `${path}/`;
  const home = here === "/";
  const [stretch, setStretch] = useState(0);
  const [left, setLeft] = useState(false);
  /* Has the reader left the roadside? Only the road has one. */
  const riding = home && left;
  const frame = useRef(0);

  /* Going to another page closes whatever is open over this one. */
  useEffect(() => {
    panel.set("");
    glovebox.set(false);
  }, [path]);

  /* On the road: which stretch is under the middle of the screen, and whether the reader has left the roadside. */
  useEffect(() => {
    if (!home) return;
    const read = () => {
      const mid = window.innerHeight * 0.5;
      let at = 0;
      mirror.stretches.forEach((s, i) => {
        const part = document.querySelector<HTMLElement>(s.at);
        if (part && part.getClientRects().length > 0 && part.getBoundingClientRect().top <= mid) at = i;
      });
      setStretch(at);
      const hero = document.querySelector<HTMLElement>(".hero");
      setLeft(!!hero && hero.getBoundingClientRect().bottom < window.innerHeight * 0.35);
    };
    const onScroll = () => {
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(read);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame.current);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [home, mirror.stretches]);

  return (
    <>
      <header className="top-bar" data-riding={riding ? "" : undefined}>
        <div className="top-bar-row shell">
          <Link
            href="/"
            className="ride-name"
            onClick={(e) => {
              if (!home) return;
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
            }}
          >
            {brand}
          </Link>
          <nav aria-label={pagesLabel} className="top-links instr">
            {pages.map((p) => (
              <Link key={p.href} href={p.href} className="top-link" aria-current={p.href === here ? "page" : undefined}>
                {p.label}
              </Link>
            ))}
            <a
              href={page(how.href)}
              className="top-link top-how"
              aria-haspopup="dialog"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                openPanel("how");
              }}
            >
              {how.label}
            </a>
          </nav>
          <div className="top-tools instr">
            {preview ? (
              <button type="button" className="preview-badge" aria-haspopup="dialog" onClick={() => openPanel("preview")}>
                {preview}
              </button>
            ) : null}
            <button type="button" className="top-menu" aria-haspopup="dialog" onClick={() => openPanel("goto")}>
              <Menu aria-hidden="true" />
              <span>{menu}</span>
            </button>
          </div>
        </div>
      </header>

      {home ? (
        <button
          type="button"
          className="mirror instr"
          data-on={riding ? "" : undefined}
          tabIndex={riding ? 0 : -1}
          aria-hidden={riding ? undefined : true}
          aria-haspopup="dialog"
          aria-label={`${mirror.stretches[stretch]?.label ?? ""}. ${mirror.label}`}
          title={mirror.label}
          onClick={() => openPanel("goto")}
        >
          <span className="mirror-glass">
            <span className="mirror-here">{mirror.stretches[stretch]?.label}</span>
            <span className="mirror-lights" aria-hidden="true">
              {mirror.stretches.map((s, i) => (
                <i key={s.at} data-on={i === stretch ? "" : undefined} data-past={i < stretch ? "" : undefined} />
              ))}
            </span>
          </span>
        </button>
      ) : null}
    </>
  );
}
