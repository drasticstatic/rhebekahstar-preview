"use client";
import { useSyncExternalStore } from "react";
import { createStore, mark } from "./createStore";

/*
 * What the dashboard holds. Every value lives in memory for this visit only.
 *
 *   scheme   the colours: "night" or "daybreak". Each is a place of its own, not a dark and a light mode.
 *   view     the road: "3d" (the scene in three.js, with its movement) or "2d" (the drawing, which keeps still)
 *   lights   the car's lamps, and how much is going on: "down" (quiet the mind), "dipped", "full" (everything at once)
 *   rainbow  Rainbow Warriors: the spectrum let off its lead
 *   sound    off until someone asks for it
 *   effects  the single switches in the glovebox
 *   panel    which panel is open over the page, if any
 */
export type Scheme = "night" | "daybreak";
export type Lights = "down" | "dipped" | "full";
export type View = "3d" | "2d";

export const lights = createStore<Lights>("dipped", (v) => mark("lights", v));
export const rainbow = createStore<boolean>(false, (v) => mark("rainbow", v ? "on" : null));
/* The stage (SceneStage) sets this to "2d" on a device that should not be given the scene unasked. */
export const view = createStore<View>("3d", (v) => mark("view", v === "2d" ? "2d" : null));
/* Has the visitor chosen a road for this visit? Then that choice stands on every page, whatever the device would have been given. */
export const viewChosen = createStore<boolean>(false);
export const sound = createStore<boolean>(false);
/* The glovebox, and the one panel that may be open over the page besides it. While either is open the page is marked, so the scene's stage knows (SceneStage). */
export type PanelName = "" | "how" | "preview" | "support" | "goto";
export const glovebox = createStore<boolean>(false, () => modalMark());
export const panel = createStore<PanelName>("", () => modalMark());
function modalMark() {
  mark("modal", panel.get() || (glovebox.get() ? "glovebox" : null));
}
/** Open a panel over the page (or close whichever is open, with ""). The glovebox makes way for it. */
export function openPanel(name: PanelName) {
  if (name) glovebox.set(false);
  panel.set(name);
}
/** Open or close the glovebox. A panel makes way for it. */
export function openGlovebox(open = true) {
  if (open) panel.set("");
  glovebox.set(open);
}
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

/** The visitor chooses the road: 3D or 2D. */
export function chooseView(next: View) {
  viewChosen.set(true);
  view.set(next);
}

/** Step the lamps round: down, dipped, full, and back to down. */
export function nextLights() {
  const order: Lights[] = ["down", "dipped", "full"];
  lights.set(order[(order.indexOf(lights.get()) + 1) % order.length]);
}
