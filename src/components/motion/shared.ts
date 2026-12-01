"use client";
import { useSyncExternalStore } from "react";
import { motionValue } from "framer-motion";
import { effects, lights } from "@/stores/dash";

/*
 * Three numbers every moving thing reads, kept as motion values so that
 * changing them moves the page without redrawing it:
 *
 *   breath     0 (empty) to 1 (full), on the 4-7-8 clock
 *   leanX/Y    where the pointer is, -0.5 to 0.5, so the scene can lean towards it
 *
 * <Pulse /> in the shell keeps them fed. Nothing here starts anything by itself.
 */
export const breath = motionValue(0.5);
export const leanX = motionValue(0);
export const leanY = motionValue(0);

const REDUCED = "(prefers-reduced-motion: reduce)";

function onChange(cb: () => void) {
  const mq = window.matchMedia(REDUCED);
  mq.addEventListener("change", cb);
  const a = effects.subscribe(cb);
  const b = lights.subscribe(cb);
  return () => {
    mq.removeEventListener("change", cb);
    a();
    b();
  };
}

/**
 * Is depth and movement wanted? Off for reduced motion, off when the visitor
 * switched it off in the glovebox, and off with the lights down (where the
 * breath is the only thing left moving).
 *
 * It is also off on the server side and until the page is in a browser. So
 * the page that is sent out is always the plain one, with every word in its
 * place, and movement is added only where it is wanted: a visitor without
 * scripts, or with reduced motion, never gets a layout that waits to be moved.
 */
export function useMotionOk(): boolean {
  return useSyncExternalStore(
    onChange,
    () => !window.matchMedia(REDUCED).matches && effects.get().motion && lights.get() !== "down",
    () => false,
  );
}

/** Is the breath wanted? Only reduced motion stops it. */
export function useBreathOk(): boolean {
  return useSyncExternalStore(
    onChange,
    () => !window.matchMedia(REDUCED).matches,
    () => false,
  );
}
