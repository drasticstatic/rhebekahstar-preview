/*
 * A small repeatable random-number maker. Given the same starting number it
 * gives the same run of numbers every time, so the faint stars sit in the same
 * places on every visit and every device.
 */
export function mulberry(start: number): () => number {
  let a = start >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A bell-shaped spread around zero, roughly -1 to 1. */
export const bell = (rand: () => number) => (rand() + rand() + rand() + rand() - 2) / 2;
