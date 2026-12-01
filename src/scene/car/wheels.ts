/*
 * Wheels: a tyre with a real section and a hint of tread, a plain polished
 * disc, and the dark house the wheel stands in. All four stand on y = 0.
 */

import { SIZE } from "./form";
import { Soup } from "./soup";

/** Turn a profile of [radius, across] points round the axle (the x axis). Normals follow the profile and face away from `core`. */
function turn(profile: ReadonlyArray<readonly [number, number]>, steps: number, core: readonly [number, number]): Soup {
  const soup = new Soup();
  const n = profile.length;
  for (let s = 0; s <= steps; s++) {
    const a = (s / steps) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    for (let i = 0; i < n; i++) {
      const before = profile[Math.max(0, i - 1)];
      const after = profile[Math.min(n - 1, i + 1)];
      /* the profile's tangent in (radius, across); its normal is that, turned a quarter */
      let tr = after[0] - before[0];
      let tx = after[1] - before[1];
      const tl = Math.hypot(tr, tx) || 1;
      tr /= tl;
      tx /= tl;
      let nr = tx;
      let nx = -tr;
      const [r, x] = profile[i];
      if (nr * (r - core[0]) + nx * (x - core[1]) < 0) {
        nr = -nr;
        nx = -nx;
      }
      soup.add(x, r * ca, r * sa, nx, nr * ca, nr * sa);
    }
  }
  for (let s = 0; s < steps; s++) {
    for (let i = 0; i < n - 1; i++) {
      const a = s * n + i;
      const b = a + 1;
      const c = a + n;
      const d = c + 1;
      soup.face(a, b, d);
      soup.face(a, d, c);
    }
  }
  return soup;
}

function place(soup: Soup, x: number, y: number, z: number, mirror: boolean): Soup {
  const made = soup.clone();
  if (mirror) {
    /* a mirror turns every face over: wind them back */
    for (let i = 0; i < made.idx.length; i += 3) {
      const t = made.idx[i + 1];
      made.idx[i + 1] = made.idx[i + 2];
      made.idx[i + 2] = t;
    }
  }
  return made.move((p, at, n) => {
    if (mirror) {
      p[at] = -p[at];
      n[at] = -n[at];
    }
    p[at] += x;
    p[at + 1] += y;
    p[at + 2] += z;
  });
}

export interface Wheels {
  tyres: Soup;
  discs: Soup;
  houses: Soup;
  /** The rear wheel houses as the cabin sees them. */
  covers: Soup;
}

export function buildWheels(detail: number): Wheels {
  const R = SIZE.wheelRadius;
  const w = SIZE.tyreWidth / 2;
  const rim = 0.298;

  /* The tyre, from the bead on the outside (positive across) over the tread to the bead on the inside. */
  const section: [number, number][] = [
    [rim, w * 0.86],
    [rim + 0.012, w * 0.93],
    [rim + 0.04, w * 0.99],
    [R - 0.05, w],
    [R - 0.03, w * 0.97],
    [R - 0.011, w * 0.9],
    [R - 0.003, w * 0.8],
  ];
  /* the tread: four ribs with three grooves between them */
  const grooves = detail > 0.8 ? [0.5, 0, -0.5] : [];
  let across = 0.8;
  for (const g of grooves) {
    section.push([R, w * (across - 0.03)], [R, w * (g + 0.075)], [R - 0.008, w * (g + 0.045)], [R - 0.008, w * (g - 0.045)], [R, w * (g - 0.075)]);
    across = g;
  }
  section.push([R, -w * 0.77], [R - 0.003, -w * 0.8], [R - 0.011, -w * 0.9], [R - 0.03, -w * 0.97], [R - 0.05, -w], [rim + 0.04, -w * 0.99], [rim, -w * 0.86]);
  const tyre = turn(section, Math.round(60 * detail), [(R + rim) / 2, 0]);

  /* The disc: plain and polished, a shallow dome, a step, a rolled edge. */
  const face = w * 0.8;
  const disc = turn(
    [
      [0.0005, face + 0.018],
      [0.035, face + 0.0175],
      [0.07, face + 0.015],
      [0.115, face + 0.009],
      [0.17, face - 0.002],
      [0.225, face - 0.016],
      [0.248, face - 0.022],
      [0.258, face - 0.0225],
      [0.267, face - 0.016],
      [0.282, face - 0.012],
      [0.292, face - 0.014],
      [rim + 0.002, face - 0.024],
      [rim + 0.001, w * 0.84],
    ],
    Math.round(48 * detail),
    [0.1, face - 0.3],
  );

  /* The back of the wheel, so nothing is seen through it. */
  const back = turn(
    [
      [rim, -w * 0.86],
      [0.001, -w * 0.86],
    ],
    Math.round(32 * detail),
    [0.1, 0],
  );

  /* The wheel house: a dark drum over the wheel and a wall behind it. */
  const hx0 = 0.6 - SIZE.trackHalf;
  const hx1 = 0.14;
  const drum = new Soup();
  const drumSteps = Math.round(36 * detail);
  const HR = R + 0.085;
  for (let s = 0; s <= drumSteps; s++) {
    const a = -0.48 + (s / drumSteps) * (Math.PI + 0.96);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    drum.add(hx0, HR * sa, HR * ca, 0, -sa, -ca);
    drum.add(hx1, HR * sa, HR * ca, 0, -sa, -ca);
    if (s > 0) {
      const b = s * 2;
      drum.face(b - 2, b - 1, b + 1);
      drum.face(b - 2, b + 1, b);
    }
  }
  const wall = drum.count;
  const hub = drum.add(hx0, 0, 0, 1, 0, 0);
  for (let s = 0; s <= drumSteps; s++) {
    const a = -0.48 + (s / drumSteps) * (Math.PI + 0.96);
    drum.add(hx0, HR * Math.sin(a), HR * Math.cos(a), 1, 0, 0);
    if (s > 0) drum.face(hub, wall + s, wall + 1 + s);
  }

  /* Inside the car the rear wheel houses are upholstered: the same drum, seen from the cabin. */
  const cover = new Soup();
  const CR = HR + 0.014;
  const cx0 = hx0 - 0.014;
  for (let s = 0; s <= drumSteps; s++) {
    const a = -0.48 + (s / drumSteps) * (Math.PI + 0.96);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    cover.add(cx0, CR * sa, CR * ca, 0, sa, ca);
    cover.add(hx1, CR * sa, CR * ca, 0, sa, ca);
    if (s > 0) {
      const b = s * 2;
      cover.face(b - 2, b - 1, b + 1);
      cover.face(b - 2, b + 1, b);
    }
  }
  const coverWall = cover.count;
  const coverHub = cover.add(cx0, 0, 0, -1, 0, 0);
  for (let s = 0; s <= drumSteps; s++) {
    const a = -0.48 + (s / drumSteps) * (Math.PI + 0.96);
    cover.add(cx0, CR * Math.sin(a), CR * Math.cos(a), -1, 0, 0);
    if (s > 0) cover.face(coverHub, coverWall + s, coverWall + 1 + s);
  }

  const tyres = new Soup();
  const discs = new Soup();
  const houses = new Soup();
  const covers = new Soup();
  for (const side of [-1, 1]) {
    for (const z of [SIZE.frontAxleZ, SIZE.rearAxleZ]) {
      const x = side * SIZE.trackHalf;
      tyres.append(place(tyre, x, R, z, side < 0));
      tyres.append(place(back, x, R, z, side < 0));
      discs.append(place(disc, x, R, z, side < 0));
      houses.append(place(drum, x, R, z, side < 0));
      if (z > 0) covers.append(place(cover, x, R, z, side < 0));
    }
  }
  return { tyres, discs, houses, covers };
}
