/*
 * Small numbers: easing, a repeatable random-number maker, and smooth noise.
 * Everything here is pure, so the same place is the same on every visit.
 */

export const TAU = Math.PI * 2;
export const RAD = Math.PI / 180;

export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** 0 outside [a, d], 1 inside [b, c], eased between. */
export const window4 = (a: number, b: number, c: number, d: number, v: number) => smooth(a, b, v) * (1 - smooth(c, d, v));
/** A bump: 0 at the ends, 1 in the middle. */
export const bump = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return Math.sin(t * Math.PI) ** 2;
};

/** The same run of numbers for the same starting number. */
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

function hash2(ix: number, iy: number, salt: number): number {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(salt, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Smooth noise on a plane, 0 to 1. */
export function noise2(x: number, y: number, salt = 0): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = hash2(ix, iy, salt);
  const b = hash2(ix + 1, iy, salt);
  const c = hash2(ix, iy + 1, salt);
  const d = hash2(ix + 1, iy + 1, salt);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

/** Several sizes of noise laid over each other, 0 to 1. */
export function fbm2(x: number, y: number, octaves: number, salt = 0): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let fx = x;
  let fy = y;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise2(fx, fy, salt + i * 17);
    norm += amp;
    amp *= 0.5;
    /* Each size is turned a little against the last, so no grain shows. */
    const nx = fx * 1.6 - fy * 1.2;
    fy = fx * 1.2 + fy * 1.6;
    fx = nx;
  }
  return sum / norm;
}

/** Noise with sharp crests, 0 to 1: ridges and spurs. */
export function ridge2(x: number, y: number, octaves: number, salt = 0): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let fx = x;
  let fy = y;
  let prev = 1;
  for (let i = 0; i < octaves; i++) {
    let n = 1 - Math.abs(noise2(fx, fy, salt + i * 31) * 2 - 1);
    n *= n;
    sum += amp * n * prev;
    norm += amp;
    prev = n;
    amp *= 0.5;
    const nx = fx * 1.7 - fy * 1.1;
    fy = fx * 1.1 + fy * 1.7;
    fx = nx;
  }
  return sum / norm;
}

/** A table of a function, read back with straight lines between its entries. */
export class Table {
  private readonly values: Float64Array;
  constructor(
    private readonly from: number,
    private readonly step: number,
    count: number,
    fill: (x: number) => number,
  ) {
    this.values = new Float64Array(count);
    for (let i = 0; i < count; i++) this.values[i] = fill(from + i * step);
  }
  static integral(from: number, to: number, step: number, rate: (x: number) => number, start = 0): Table {
    const count = Math.ceil((to - from) / step) + 1;
    const t = new Table(from, step, count, () => 0);
    let sum = start;
    t.values[0] = sum;
    for (let i = 1; i < count; i++) {
      const x0 = from + (i - 1) * step;
      sum += (rate(x0) + 4 * rate(x0 + step / 2) + rate(x0 + step)) * (step / 6);
      t.values[i] = sum;
    }
    return t;
  }
  at(x: number): number {
    const f = (x - this.from) / this.step;
    const n = this.values.length;
    if (f <= 0) return this.values[0];
    if (f >= n - 1) return this.values[n - 1];
    const i = Math.floor(f);
    return this.values[i] + (this.values[i + 1] - this.values[i]) * (f - i);
  }
  /** Take a constant away from every entry (to set where zero is). */
  shift(by: number): this {
    for (let i = 0; i < this.values.length; i++) this.values[i] -= by;
    return this;
  }
}
