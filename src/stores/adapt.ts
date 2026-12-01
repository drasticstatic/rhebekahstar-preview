"use client";
import { createStore } from "./createStore";

/*
 * Night vision. Eyes take time to get used to the dark, and so does this
 * page: `adapt` goes from a little above 0 (a few dozen bright stars) to 1
 * (thousands, and the Milky Way) over a minute or two. Keeping still makes it
 * quicker. It never goes back down, and nothing is kept after the visit.
 */
export const adapt = createStore<number>(0.08);

const FULL_AFTER_S = 110; // moving about
const STILL_FASTER = 2.4; // keeping still

let timer = 0;
let lastInput = 0;
let users = 0;

const touched = () => {
  lastInput = performance.now();
};

/** Start the slow clock. Returns a function that stops it. With `atOnce` the sky is simply all there. */
export function watchTheDark(atOnce: boolean): () => void {
  if (atOnce) {
    adapt.set(1);
    return () => {};
  }
  users += 1;
  if (users === 1) {
    lastInput = performance.now();
    window.addEventListener("scroll", touched, { passive: true });
    window.addEventListener("pointermove", touched, { passive: true });
    window.addEventListener("keydown", touched);
    let then = performance.now();
    timer = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(1, (now - then) / 1000);
      then = now;
      if (document.hidden) return;
      const level = adapt.get();
      if (level >= 1) return;
      const still = now - lastInput > 1400;
      adapt.set(Math.min(1, level + (dt / FULL_AFTER_S) * (still ? STILL_FASTER : 1)));
    }, 200);
  }
  return () => {
    users -= 1;
    if (users > 0) return;
    window.clearInterval(timer);
    window.removeEventListener("scroll", touched);
    window.removeEventListener("pointermove", touched);
    window.removeEventListener("keydown", touched);
  };
}
