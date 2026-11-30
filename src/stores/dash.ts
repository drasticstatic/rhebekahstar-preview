"use client";
import { useSyncExternalStore } from "react";
import { createStore, mark } from "./createStore";

/*
 * What the dashboard holds. Every value lives in memory for this visit only.
 *
 *   scheme   the colours: "night" or "daybreak". Each is a place of its own, not a dark and a light mode.
 *   lights   the car's lamps, and how much is going on: "down" (quiet the mind), "dipped", "full" (everything at once)
 *   rainbow  Rainbow Warriors: the spectrum let off its lead
 *   sound    off until someone asks for it
 *   effects  the single switches in the glovebox
 */
export type Scheme = "night" | "daybreak";
export type Lights = "down" | "dipped" | "full";

export const lights = createStore<Lights>("dipped", (v) => mark("lights", v));
export const rainbow = createStore<boolean>(false, (v) => mark("rainbow", v ? "on" : null));
export const sound = createStore<boolean>(false);
export const glovebox = createStore<boolean>(false);
export const listening = createStore<boolean>(false);

export interface Effects {
  /** Depth, speed and the scenes. The breath is not part of this: it stops only for reduced motion. */
  motion: boolean;
  /** Stardust behind the pointer. */
  trail: boolean;
  /** The names beside the bright stars. */
  names: boolean;
}
export const effects = createStore<Effects>({ motion: true, trail: true, names: false }, (v) => {
  mark("motion", v.motion ? null : "off");
});

/* The scheme. The page already wears one before any script runs (the stylesheet decides); this reads it back. */
const schemeListeners = new Set<() => void>();
function readScheme(): Scheme {
  const html = document.documentElement;
  const worn = html.dataset.scheme;
  if (worn === "night" || worn === "daybreak") return worn;
  if (html.dataset.first === "device" && window.matchMedia("(prefers-color-scheme: light)").matches) return "daybreak";
  return "night";
}
function subscribeScheme(l: () => void) {
  schemeListeners.add(l);
  const mq = window.matchMedia("(prefers-color-scheme: light)");
  mq.addEventListener("change", l);
  return () => {
    schemeListeners.delete(l);
    mq.removeEventListener("change", l);
  };
}
export const scheme = {
  use: (): Scheme => useSyncExternalStore(subscribeScheme, readScheme, () => "night"),
  get: (): Scheme => (typeof document === "undefined" ? "night" : readScheme()),
  set(next: Scheme) {
    mark("scheme", next);
    schemeListeners.forEach((l) => l());
  },
  subscribe: subscribeScheme,
};

/** Step the lamps round: down, dipped, full, and back to down. */
export function nextLights() {
  const order: Lights[] = ["down", "dipped", "full"];
  lights.set(order[(order.indexOf(lights.get()) + 1) % order.length]);
}
