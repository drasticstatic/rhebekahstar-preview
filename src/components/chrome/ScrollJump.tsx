"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";

/**
 * A small button that rides at the foot of a long panel (the glovebox, the
 * support window, any panel): near the top it jumps to the end; further down
 * it goes back to the top. It shows only when there is more to scroll. It
 * belongs to the nearest box that scrolls, so it needs no wiring: it is the
 * last thing inside.
 */
export default function ScrollJump({ labels }: { labels: { bottom: string; top: string } }) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"hidden" | "down" | "up">("hidden");

  const scroller = () => {
    let box: HTMLElement | null = ref.current?.parentElement ?? null;
    while (box && box !== document.body) {
      if (/(auto|scroll)/.test(getComputedStyle(box).overflowY)) return box;
      box = box.parentElement;
    }
    return null;
  };

  useEffect(() => {
    const box = scroller();
    if (!box) return;
    const update = () => {
      const room = box.scrollHeight - box.clientHeight;
      if (room < 48) setState("hidden");
      else setState(box.scrollTop < room / 2 ? "down" : "up");
    };
    update();
    box.addEventListener("scroll", update, { passive: true });
    const sized = new ResizeObserver(update);
    sized.observe(box);
    Array.from(box.children).forEach((child) => sized.observe(child));
    return () => {
      box.removeEventListener("scroll", update);
      sized.disconnect();
    };
  }, []);

  const go = () => {
    const box = scroller();
    if (!box) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.scrollTo({ top: state === "down" ? box.scrollHeight : 0, behavior: still ? "auto" : "smooth" });
  };

  const label = state === "down" ? labels.bottom : labels.top;
  return (
    <div ref={ref} className="jump-dock" data-on={state === "hidden" ? undefined : ""}>
      {state === "hidden" ? null : (
        <button type="button" className="jump-button" onClick={go} aria-label={label} title={label}>
          {state === "down" ? <ArrowDown aria-hidden="true" /> : <ArrowUp aria-hidden="true" />}
        </button>
      )}
    </div>
  );
}
