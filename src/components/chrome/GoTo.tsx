"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { openPanel, panel } from "@/stores/dash";

/**
 * The list of places to go, opened with the / key or from the mirror. There
 * is nothing to fill in: typing a few letters moves to the first place whose
 * name holds them, the arrow keys step through the list, and Enter goes.
 * The same list is the menu on a phone, and what the mirror opens.
 */
export default function GoTo({
  name,
  places,
  none,
}: {
  name: "goto";
  places: { href: string; label: string; page?: boolean }[];
  none: string;
}) {
  const open = panel.use() === name;
  const path = usePathname();
  const here = path.endsWith("/") ? path : `${path}/`;
  const list = useRef<HTMLUListElement>(null);
  const [typed, setTyped] = useState({ word: "", missed: false });

  /* Opened: start on the page being read. */
  useEffect(() => {
    if (!open) return;
    /* The panel is shown a moment after this runs, and nothing in it can take the keyboard before then. */
    const frame = requestAnimationFrame(() => {
      const links = Array.from(list.current?.querySelectorAll<HTMLAnchorElement>("a") ?? []);
      (links.find((a) => a.getAttribute("aria-current") === "page") ?? links[0])?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open]);

  /* Letters typed are forgotten after a moment, so the next word starts fresh. */
  useEffect(() => {
    if (!typed.word) return;
    const t = window.setTimeout(() => setTyped({ word: "", missed: false }), 1100);
    return () => window.clearTimeout(t);
  }, [typed]);

  const key = (e: React.KeyboardEvent<HTMLUListElement>) => {
    const links = Array.from(list.current?.querySelectorAll<HTMLAnchorElement>("a") ?? []);
    const at = links.indexOf(document.activeElement as HTMLAnchorElement);
    const to = (i: number) => links[(i + links.length) % links.length]?.focus();
    if (e.key === "ArrowDown") {
      e.preventDefault();
      to(at + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      to(at - 1);
    } else if (e.key === "Home") {
      e.preventDefault();
      to(0);
    } else if (e.key === "End") {
      e.preventDefault();
      to(links.length - 1);
    } else if (e.key.length === 1 && /\S/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const word = (typed.word + e.key).toLowerCase();
      const names = places.map((p) => p.label.toLowerCase());
      let i = names.findIndex((n) => n.replace(/^the /, "").startsWith(word) || n.startsWith(word));
      if (i < 0) i = names.findIndex((n) => n.includes(word));
      setTyped({ word, missed: i < 0 });
      if (i >= 0) links[i]?.focus();
    }
  };

  return (
    <>
      <ul ref={list} className="goto-list" onKeyDown={key}>
        {places.map((p) => (
          <li key={p.href} data-page={p.page ? "" : undefined}>
            <Link href={p.href} aria-current={p.page && p.href === here ? "page" : undefined} onClick={() => openPanel("")}>
              {p.label}
            </Link>
          </li>
        ))}
      </ul>
      <p className="goto-typed instr" aria-live="polite">
        {typed.missed ? none : typed.word}
      </p>
    </>
  );
}
