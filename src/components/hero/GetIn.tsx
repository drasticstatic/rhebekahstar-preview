"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useMotionOk } from "@/components/motion/shared";

/**
 * "Get in." Without motion it is a plain link to the ride. With motion it is
 * the step through the open door: the light from the car grows to fill the
 * screen, the page moves to the first hour behind it, and the light clears to
 * show the road ahead.
 */
export default function GetIn({ label }: { label: string }) {
  const ok = useMotionOk();
  const [stepping, setStepping] = useState<{ x: number; y: number } | null>(null);

  const go = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!ok) return;
    const ride = document.getElementById("ride");
    if (!ride) return;
    e.preventDefault();
    /* The light starts where the open door is, if the car can be found; otherwise from the button. */
    const door = document.querySelector<HTMLElement>("[data-door-at]");
    const box = (door ?? e.currentTarget).getBoundingClientRect();
    setStepping({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
    window.setTimeout(() => {
      ride.scrollIntoView({ behavior: "instant", block: "start" });
      history.replaceState(null, "", "#ride");
      ride.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
    }, 760);
    window.setTimeout(() => setStepping(null), 900);
  };

  return (
    <>
      <a href="#ride" className="btn btn-main" onClick={go}>
        {label}
      </a>
      <AnimatePresence>
        {stepping ? (
          <motion.div
            key="door"
            className="step-through"
            aria-hidden="true"
            style={{ "--door-x": `${stepping.x}px`, "--door-y": `${stepping.y}px` } as React.CSSProperties}
            initial={{ clipPath: `circle(0px at ${stepping.x}px ${stepping.y}px)`, opacity: 1 }}
            animate={{ clipPath: `circle(160vmax at ${stepping.x}px ${stepping.y}px)`, opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ clipPath: { duration: 0.75, ease: [0.5, 0, 0.75, 0] }, opacity: { duration: 1.1, ease: "easeOut" } }}
          />
        ) : null}
      </AnimatePresence>
    </>
  );
}
