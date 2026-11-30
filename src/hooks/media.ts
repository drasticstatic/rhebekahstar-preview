"use client";
import { useSyncExternalStore } from "react";

/* What the device says about itself. Each answer is false until the page is in a browser. */
function mediaStore(query: string) {
  const subscribe = (cb: () => void) => {
    const mq = window.matchMedia(query);
    mq.addEventListener("change", cb);
    return () => mq.removeEventListener("change", cb);
  };
  const get = () => window.matchMedia(query).matches;
  return () => useSyncExternalStore(subscribe, get, () => false);
}

export const useReducedMotion = mediaStore("(prefers-reduced-motion: reduce)");
export const useCoarsePointer = mediaStore("(pointer: coarse)");
export const useFinePointer = mediaStore("(pointer: fine)");
export const useNarrow = mediaStore("(max-width: 56rem)");

/** For code outside a component (the canvases): is motion wanted right now? */
export function motionAllowed(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  return document.documentElement.dataset.motion !== "off";
}
