/*
 * The breath: 4-7-8. In for four seconds, held for seven, out for eight.
 * One clock for the whole site, counted from the moment the page opened, so
 * everything that breathes rises, rests and falls together.
 *
 * No framework here: the canvases, the 3D car and the page all ask this file.
 */
export const BREATH = { in: 4, hold: 7, out: 8 } as const;
export const BREATH_SECONDS = BREATH.in + BREATH.hold + BREATH.out; // 19

export type BreathPhase = "in" | "hold" | "out";

export interface BreathNow {
  phase: BreathPhase;
  /** 0 (empty) to 1 (full), eased so it never jerks at the turns. */
  level: number;
  /** How far through this phase, 0 to 1. */
  through: number;
  /** Whole seconds left in this phase, counted the way a person counts: 4 3 2 1. */
  count: number;
}

const ease = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t);

export function breathAt(ms: number): BreathNow {
  const s = ((ms / 1000) % BREATH_SECONDS + BREATH_SECONDS) % BREATH_SECONDS;
  if (s < BREATH.in) {
    const through = s / BREATH.in;
    return { phase: "in", level: ease(through), through, count: Math.ceil(BREATH.in - s) };
  }
  if (s < BREATH.in + BREATH.hold) {
    const into = s - BREATH.in;
    return { phase: "hold", level: 1, through: into / BREATH.hold, count: Math.ceil(BREATH.hold - into) };
  }
  const into = s - BREATH.in - BREATH.hold;
  const through = into / BREATH.out;
  return { phase: "out", level: 1 - ease(through), through, count: Math.ceil(BREATH.out - into) };
}

/** The level right now, for anything that only needs the one number. */
export const breathLevel = () => breathAt(typeof performance === "undefined" ? 0 : performance.now()).level;
