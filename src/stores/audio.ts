"use client";
import { createTone, type Tone } from "@/engines/tone";
import { sound } from "./dash";

/*
 * The one voice of the site. It is made the first time someone asks for
 * sound, and never before: a browser only lets a page make sound in answer
 * to a click or a key, so the turning-on happens right inside that click.
 */
let tone: Tone | null = null;
let root = 146.83;

export const audio = {
  get tone() {
    return tone;
  },
  /** The note everything is tuned from. Set once by the shell from src/data/voice.ts. */
  setRoot(hz: number) {
    root = hz;
    tone?.setRoot(hz);
  },
  getRoot: () => tone?.getRoot() ?? root,
  /** Call from a click or a key press. */
  async on() {
    tone ??= createTone(root);
    sound.set(true);
    try {
      await tone.start();
      tone.hold(true);
    } catch {
      sound.set(false);
    }
  },
  off() {
    sound.set(false);
    tone?.hold(false);
    tone?.stop();
  },
  toggle() {
    if (sound.get()) audio.off();
    else void audio.on();
  },
  /** Strike a star, if sound is on. */
  strike(degree: number, velocity = 0.6, pan = 0) {
    if (sound.get()) tone?.strike(degree, velocity, pan);
  },
  phrase(degrees: number[], gap = 220) {
    if (sound.get()) return tone?.phrase(degrees, gap);
  },
};
