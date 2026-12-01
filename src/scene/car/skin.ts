/*
 * The skin: a regular net of points thrown over the field from form.ts.
 *
 * Stations run from the tip of the prow to the tip of the tail. Round each
 * station is a ring of points. A point is found by walking in from outside
 * along a ray until the field turns negative, so every point lies exactly on
 * the body and carries the body's true normal.
 *
 * Three kinds of ring:
 *   the middle   flat rings across the car, cast from a line just above the floor;
 *   the nose     the first flat ring shrunk toward its middle and thrown forward,
 *                so the prow and the wings' noses are met head on;
 *   the tail     a fan from a point inside the stern.
 *
 * Each ring is then re-spaced along itself until its points are evenly spread,
 * closer together where it bends, so a steep wall gets its share. The right
 * half is cast and the left half is its mirror: the car is exactly symmetrical.
 */

import type { Form } from "./form";
import { Soup } from "./soup";

const CAP_Z = -2.7;
const CAP_FAN = 0.85;
const CAP_Y = 0.62;
const REAR_Z = 2.92;
const REAR_Y = 0.64;
const REACH = 2.7;

interface Ray {
  ox: number;
  oy: number;
  oz: number;
  dx: number;
  dy: number;
  dz: number;
}

/** Walk in from outside until the field turns negative, then close in on the crossing. */
function strike(form: Form, ray: Ray): number {
  let t = REACH;
  let tOut = REACH;
  let fOut = form.field(ray.ox + ray.dx * t, ray.oy + ray.dy * t, ray.oz + ray.dz * t);
  let f = fOut;
  let guard = 0;
  while (f > 0 && guard++ < 240) {
    tOut = t;
    fOut = f;
    t -= Math.min(0.12, Math.max(0.0025, f * 0.6));
    if (t <= 0) return 0;
    f = form.field(ray.ox + ray.dx * t, ray.oy + ray.dy * t, ray.oz + ray.dz * t);
  }
  let tIn = t;
  let fIn = f;
  if (fOut <= 0) return tIn;
  /* false position, with the stale end halved so it cannot stall */
  let side = 0;
  for (let i = 0; i < 14; i++) {
    const mid = tIn + ((tOut - tIn) * -fIn) / (fOut - fIn);
    const fm = form.field(ray.ox + ray.dx * mid, ray.oy + ray.dy * mid, ray.oz + ray.dz * mid);
    if (Math.abs(fm) < 8e-6 || tOut - tIn < 1e-5) return mid;
    if (fm > 0) {
      tOut = mid;
      fOut = fm;
      if (side === 1) fIn *= 0.5;
      side = 1;
    } else {
      tIn = mid;
      fIn = fm;
      if (side === -1) fOut *= 0.5;
      side = -1;
    }
  }
  return (tIn + tOut) / 2;
}

export interface SkinOptions {
  /** Stations from prow to tail. */
  stations: number;
  /** Points round half a ring, top to bottom, both ends on the centre line. */
  half: number;
}

export function castSkin(form: Form, { stations, half }: SkinOptions): Soup {
  const ray: Ray = { ox: 0, oy: 0, oz: 0, dx: 0, dy: 0, dz: 0 };

  /* The line the flat rings are cast from: just above the floor, so the valleys beside the bonnet are seen from it. */
  const spineY = (z: number) => Math.max(0.2, form.line("under", z) + 0.045);

  const flat = (z: number, v: number) => {
    const theta = Math.PI * v;
    ray.ox = 0;
    ray.oy = spineY(z);
    ray.oz = z;
    ray.dx = Math.sin(theta);
    ray.dy = Math.cos(theta);
    ray.dz = 0;
  };

  /* The outline of the car at the place the nose begins, finely, to shrink and throw forward. */
  const OUT = 721;
  const outline = new Float64Array(OUT * 2);
  for (let k = 0; k < OUT; k++) {
    flat(CAP_Z, k / (OUT - 1));
    const t = strike(form, ray);
    outline[k * 2] = ray.ox + ray.dx * t;
    outline[k * 2 + 1] = ray.oy + ray.dy * t;
  }

  /** s runs 0 to 1 over the nose, 1 to 2 along the middle, 2 to 3 over the tail. v runs 0 (top) to 1 (underneath). */
  const aim = (s: number, v: number) => {
    if (s < 1) {
      const f = Math.max(0, Math.min(OUT - 1.0001, v * (OUT - 1)));
      const k = Math.floor(f);
      const w = f - k;
      const qx = outline[k * 2] * (1 - w) + outline[k * 2 + 2] * w;
      const qy = outline[k * 2 + 1] * (1 - w) + outline[k * 2 + 3] * w;
      /* thrown forward: straight ahead across the car, fanned up and down so the bonnet's top and the chin are met too */
      const tx = s * qx;
      const ty = CAP_Y + s * (qy - CAP_Y);
      const dy = (ty - CAP_Y) / CAP_FAN;
      /* and, only out at the flanks, fanned sideways, so the sides of the wings are met squarely too */
      const dx = Math.max(0, tx - 0.72) * 2.3;
      const len = Math.hypot(dx, dy, 1);
      ray.dx = dx / len;
      ray.dy = dy / len;
      ray.dz = -1 / len;
      ray.ox = tx - ray.dx * 0.6;
      ray.oy = ty - ray.dy * 0.6;
      ray.oz = CAP_Z - ray.dz * 0.6;
    } else if (s <= 2) {
      flat(CAP_Z + (REAR_Z - CAP_Z) * (s - 1), v);
    } else {
      const theta = Math.PI * v;
      const phi = ((3 - s) * Math.PI) / 2;
      const sp = Math.sin(phi);
      ray.ox = 0;
      ray.oy = REAR_Y;
      ray.oz = REAR_Z;
      ray.dx = sp * Math.sin(theta);
      ray.dy = sp * Math.cos(theta);
      ray.dz = Math.cos(phi);
    }
  };

  /* A first, coarse net, to find how far it is along the car over the surface, and where it bends. */
  const PS = 151;
  const PV = 21;
  const probe = new Float64Array(PS * PV * 3);
  for (let i = 0; i < PS; i++) {
    const s = (i / (PS - 1)) * 3;
    for (let j = 0; j < PV; j++) {
      aim(s, (j / (PV - 1)) * 0.7);
      const t = strike(form, ray);
      const at = (i * PV + j) * 3;
      probe[at] = ray.ox + ray.dx * t;
      probe[at + 1] = ray.oy + ray.dy * t;
      probe[at + 2] = ray.oz + ray.dz * t;
    }
  }
  const along = new Float64Array(PS);
  for (let i = 0; i < PS - 1; i++) {
    let longest = 0;
    let bend = 0;
    for (let j = 0; j < PV; j++) {
      const a = (i * PV + j) * 3;
      const b = a + PV * 3;
      const ux = probe[b] - probe[a];
      const uy = probe[b + 1] - probe[a + 1];
      const uz = probe[b + 2] - probe[a + 2];
      const lu = Math.hypot(ux, uy, uz);
      longest = Math.max(longest, lu);
      if (i > 0 && lu > 1e-6) {
        const c = a - PV * 3;
        const vx = probe[a] - probe[c];
        const vy = probe[a + 1] - probe[c + 1];
        const vz = probe[a + 2] - probe[c + 2];
        const lv = Math.hypot(vx, vy, vz);
        if (lv > 1e-6) bend = Math.max(bend, Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy + uz * vz) / (lu * lv)))));
      }
    }
    /* the nose is where the eye goes, and where the surface turns most: give it more of the stations */
    const nose = i < (PS - 1) / 3 ? 1.5 : 1;
    along[i + 1] = along[i] + Math.min(longest, 0.2) * (1 + 2.0 * Math.min(1, bend / 0.5)) * nose + 1e-6;
  }
  const where = new Float64Array(stations);
  for (let i = 0; i < stations; i++) {
    const want = (i / (stations - 1)) * along[PS - 1];
    let k = 0;
    while (k < PS - 2 && along[k + 1] < want) k++;
    const frac = Math.max(0, Math.min(1, (want - along[k]) / (along[k + 1] - along[k])));
    where[i] = ((k + frac) / (PS - 1)) * 3;
  }
  where[0] = 0;
  where[stations - 1] = 3;

  /* The net itself: the right half, stations by half. */
  const P = new Float64Array(stations * half * 3);
  const spread = new Float64Array(stations * half);
  const run = new Float64Array(half);
  const next = new Float64Array(half);

  const castRing = (i: number) => {
    const s = where[i];
    for (let j = 0; j < half; j++) {
      aim(s, spread[i * half + j]);
      const t = strike(form, ray);
      const at = (i * half + j) * 3;
      P[at] = j === 0 || j === half - 1 ? 0 : ray.ox + ray.dx * t;
      P[at + 1] = ray.oy + ray.dy * t;
      P[at + 2] = ray.oz + ray.dz * t;
    }
  };

  /** Move a ring's points along it until they are evenly spread, gathered where it bends. Returns how far they moved. */
  const respace = (i: number): number => {
    const base = i * half;
    run[0] = 0;
    let prevTurn = 0;
    for (let j = 0; j < half - 1; j++) {
      const a = (base + j) * 3;
      const b = a + 3;
      const ux = P[b] - P[a];
      const uy = P[b + 1] - P[a + 1];
      const uz = P[b + 2] - P[a + 2];
      const chord = Math.hypot(ux, uy, uz);
      let turn = 0;
      if (j < half - 2 && chord > 1e-7) {
        const c = b + 3;
        const vx = P[c] - P[b];
        const vy = P[c + 1] - P[b + 1];
        const vz = P[c + 2] - P[b + 2];
        const lv = Math.hypot(vx, vy, vz);
        if (lv > 1e-7) turn = Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy + uz * vz) / (chord * lv))));
      }
      let weight = chord * (1 + 2.0 * Math.min(1, Math.max(turn, prevTurn) / 0.35));
      prevTurn = turn;
      /* thin the net underneath, where nobody looks */
      if (Math.abs(uy) < 0.2 * chord && P[a + 1] < 0.55 && ux < 0) weight *= 0.3;
      run[j + 1] = run[j] + weight + 1e-9;
    }
    const total = run[half - 1];
    if (total < 1e-5) return 0;
    let k = 0;
    let moved = 0;
    next[0] = spread[base];
    next[half - 1] = spread[base + half - 1];
    for (let j = 1; j < half - 1; j++) {
      const want = (j / (half - 1)) * total;
      while (k < half - 2 && run[k + 1] < want) k++;
      const f = (want - run[k]) / (run[k + 1] - run[k]);
      next[j] = spread[base + k] + (spread[base + k + 1] - spread[base + k]) * f;
    }
    for (let j = 1; j < half - 1; j++) {
      moved = Math.max(moved, Math.abs(next[j] - spread[base + j]));
      spread[base + j] = next[j];
    }
    return moved;
  };

  const settle = (i: number, from: number, most: number) => {
    const base = i * half;
    for (let j = 0; j < half; j++) spread[base + j] = from < 0 ? j / (half - 1) : spread[from * half + j];
    for (let pass = 0; pass < most; pass++) {
      castRing(i);
      if (respace(i) < 0.0006) break;
    }
  };

  const middle = Math.floor(stations * 0.55);
  settle(middle, -1, 8);
  for (let i = middle + 1; i < stations; i++) settle(i, i - 1, 3);
  for (let i = middle - 1; i >= 0; i--) settle(i, i + 1, 3);

  /* ease each ring toward its neighbours, so the lines that run along the car are smooth, then cast the net for good */
  for (let pass = 0; pass < 3; pass++) {
    const was = spread.slice();
    for (let i = 1; i < stations - 1; i++) {
      for (let j = 1; j < half - 1; j++) {
        const at = i * half + j;
        spread[at] = (was[at - half] + 2 * was[at] + was[at + half]) / 4;
      }
    }
  }
  for (let i = 0; i < stations; i++) castRing(i);

  const ring = 2 * (half - 1);
  const soup = new Soup();
  const n = [0, 0, 0];
  for (let i = 0; i < stations; i++) {
    const row = soup.count;
    for (let j = 0; j < half; j++) {
      const at = (i * half + j) * 3;
      form.normal(P[at], P[at + 1], P[at + 2], n, 0);
      if (j === 0 || j === half - 1) {
        n[0] = 0;
        const len = Math.hypot(n[1], n[2]) || 1;
        n[1] /= len;
        n[2] /= len;
      }
      soup.add(P[at], P[at + 1], P[at + 2], n[0], n[1], n[2]);
    }
    /* the mirror, coming back up the other side */
    for (let j = half - 2; j >= 1; j--) {
      const from = (row + j) * 3;
      soup.add(-soup.pos[from], soup.pos[from + 1], soup.pos[from + 2], -soup.nrm[from], soup.nrm[from + 1], soup.nrm[from + 2]);
    }
  }

  for (let i = 0; i < stations - 1; i++) {
    for (let r = 0; r < ring; r++) {
      const a = i * ring + r;
      const b = i * ring + ((r + 1) % ring);
      const c = (i + 1) * ring + r;
      const d = (i + 1) * ring + ((r + 1) % ring);
      /* split every quad the same way (mirrored on the left side), so a highlight never zigzags */
      if (r < half - 1) {
        soup.face(a, b, d);
        soup.face(a, d, c);
      } else {
        soup.face(a, b, c);
        soup.face(b, d, c);
      }
    }
  }
  return soup;
}
