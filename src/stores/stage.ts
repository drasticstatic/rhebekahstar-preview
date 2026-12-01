"use client";
import type { Sky } from "@/engines/sky";
import type { RideScene } from "@/scene/contract";

/*
 * The one sky and the one voice, held where every part of the page can reach
 * them. The sky is made by the SkyStage when the page opens; other parts ask
 * for it here and are told when it is ready.
 */
let sky: Sky | null = null;
/* The scene drawn in three.js, when it is running (the front page, on a device that can). */
let scene: RideScene | null = null;
const sceneWaiting = new Set<() => void>();
/*
 * On a phone or a tablet the scene is not started until it is asked for.
 * "yes": it may be asked for. "coming": it has been, and is on its way.
 */
export type SceneOffer = "no" | "yes" | "coming";
let offer: SceneOffer = "no";
let whenAsked: (() => void) | null = null;
const offerWaiting = new Set<() => void>();
const waiting = new Set<(sky: Sky | null) => void>();

export const stage = {
  get sky() {
    return sky;
  },
  get scene() {
    return scene;
  },
  setScene(next: RideScene | null) {
    scene = next;
    sceneWaiting.forEach((w) => w());
  },
  get offer(): SceneOffer {
    return offer;
  },
  /** Say whether the scene may be asked for. With "yes" comes what to do when it is. */
  setOffer(next: SceneOffer, asked?: () => void) {
    if (next === "yes") whenAsked = asked ?? null;
    if (next === "no") whenAsked = null;
    if (next === offer) return;
    offer = next;
    offerWaiting.forEach((w) => w());
  },
  /** Be told when the offer changes. Returns a function that stops listening. */
  onOffer(fn: () => void): () => void {
    offerWaiting.add(fn);
    return () => void offerWaiting.delete(fn);
  },
  /** The visitor asks for the scene. Asking twice does nothing more. */
  askForScene() {
    const go = whenAsked;
    whenAsked = null;
    go?.();
  },
  /** Be told when the scene comes up or steps down. Returns a function that stops listening. */
  onScene(fn: () => void): () => void {
    sceneWaiting.add(fn);
    return () => void sceneWaiting.delete(fn);
  },
  setSky(next: Sky | null) {
    sky = next;
    waiting.forEach((w) => w(next));
  },
  /** Run something now if the sky is there, and again whenever it is remade. Returns a function that stops listening. */
  withSky(fn: (sky: Sky | null) => void): () => void {
    waiting.add(fn);
    if (sky) fn(sky);
    return () => void waiting.delete(fn);
  },
};
