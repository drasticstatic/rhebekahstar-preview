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
