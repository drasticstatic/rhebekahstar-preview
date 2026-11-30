/*
 * The route: one real road through one real piece of country, about two and
 * a half kilometres of it, worked out from sums so it is the same every time.
 *
 * `r` is metres along the road from where the car stands at the roadside
 * (r = 0); the road runs toward -Z, so a place r metres on is at z = -r.
 * The journey number j (the page's scroll) maps to r through distanceAt(j):
 * scrolling is what moves the car, and scrolling back retraces it exactly.
 *
 *   r < 0          the straight the car arrives along
 *   hour one       gentle bends and dips through paddocks
 *   hour two       a cutting through a spur (the glow-worms), then a long
 *                  rise on which the land falls away
 *   hour three     over the crest and down to a lake, where the road stops
 */
import { ROAD } from "../contract";
import { RAD, Table, bump, clamp01, fbm2, mix, ridge2, smooth, window4 } from "./num";

/** Metres a unit of the journey covers, at each point of it. The car is already rolling at 2 and has stopped by 5. */
function pace(j: number): number {
  if (j <= 2 || j >= 5) return 0;
  const rolling = mix(400, 520, smooth(2, 2.2, j));
  const hourTwo = mix(rolling, 450, smooth(3.35, 3.6, j));
  return hourTwo * (1 - smooth(4.12, 5, j));
}
const distance = Table.integral(2, 5, 0.005, pace);

/** How far along the road the car is. */
export function distanceAt(j: number): number {
  return distance.at(Math.min(5, Math.max(2, j)));
}
/** Metres per unit of the journey: how fast things go by for a given scroll. */
export const paceAt = pace;

/** Where the set pieces are, in metres along the road. */
export const PLACE = {
  from: -640,
  to: 2360,
  cutIn: distanceAt(3.0),
  cutOut: distanceAt(3.5),
  riseFrom: distanceAt(3.4),
  crest: distanceAt(4.12),
  stop: distanceAt(5),
} as const;

/* The road's heading, in radians: positive bends toward +X (the right). */
function headingRate(r: number): number {
  const h =
    5.2 * bump(110, 430, r) -
    4.4 * bump(350, PLACE.cutIn + 110, r) +
    7.5 * smooth(PLACE.crest + 40, PLACE.stop - 10, r) * (1 - 0.35 * smooth(PLACE.stop + 60, PLACE.stop + 500, r));
  return Math.tan(h * RAD);
}
function slopeAt(r: number): number {
  const p = PLACE;
  return (
    -0.011 * bump(70, 240, r) +
    0.013 * bump(230, 420, r) -
    0.005 * bump(400, p.cutIn + 40, r) +
    0.01 * window4(p.cutIn, p.cutIn + 60, p.cutOut - 60, p.cutOut, r) +
    0.125 * smooth(p.riseFrom, p.crest - 50, r) * (1 - smooth(p.crest - 55, p.crest + 20, r)) -
    0.05 * smooth(p.crest - 20, p.crest + 50, r) * (1 - smooth(p.stop - 150, p.stop - 5, r))
  );
}
const centre = Table.integral(PLACE.from, PLACE.to, 2, headingRate);
centre.shift(centre.at(0));
const level = Table.integral(PLACE.from, PLACE.to, 2, slopeAt);
level.shift(level.at(0));

/** The middle of the road: how far to the side it has wandered. */
export const centreAt = (r: number) => centre.at(r);
/** The road's height. */
export const levelAt = (r: number) => level.at(r);
/** Which way the road points (radians, positive to the right) and how steeply it climbs. */
export const headingAt = (r: number) => Math.atan(headingRate(r));
export const climbAt = (r: number) => slopeAt(r);

/** The lake the road stops beside: an oval, ahead and to the left. */
export const LAKE = {
  level: levelAt(PLACE.stop) - 1.15,
  x: centreAt(PLACE.stop) - 352,
  r: PLACE.stop + 130,
  acrossRadius: 325,
  alongRadius: 540,
} as const;

/** 0 at the lake's middle, 1 at its shore, more beyond. */
export function lakeReach(x: number, r: number): number {
  const dx = (x - LAKE.x) / LAKE.acrossRadius;
  const dr = (r - LAKE.r) / LAKE.alongRadius;
  /* the shore is not a clean oval */
  const wobble = 1 + 0.055 * (fbm2(x / 150 + 9.1, r / 150 + 3.3, 3, 77) - 0.5) * 2;
  return Math.sqrt(dx * dx + dr * dr) / wobble;
}

/** How deep the cutting's banks stand here, 0 outside it. */
export function cuttingAt(r: number): number {
  return window4(PLACE.cutIn - 30, PLACE.cutIn + 50, PLACE.cutOut - 70, PLACE.cutOut + 10, r);
}

/**
 * The height of the ground at a place. `lat` is metres to the side of the
 * road's middle (negative to the left).
 */
export function groundAt(lat: number, r: number): number {
  const a = Math.abs(lat);
  const road = levelAt(r);
  const x = centreAt(r) + lat;
  const half = ROAD.width / 2;
  /* the sealed road, its shoulder, a shallow drain, then the verge up to the fence */
  let near = road - 0.012 * Math.min(a, half) - 0.07 * smooth(half, half + 1.1, a);
  const cut = cuttingAt(r);
  near -= 0.38 * window4(half + 1.0, half + 2.3, half + 3.2, half + 5.4, a) * (1 - cut);
  near += 0.22 * (fbm2(x / 9, r / 9, 3, 5) - 0.5) * smooth(half + 1.2, half + 6, a);
  /* where the car pulls over the shoulder is a level apron of gravel, so its shade and its door's light lie flat */
  if (lat < 0 && r > -16 && r < 16) {
    const apron = window4(-16, -9, 8, 16, r) * (1 - smooth(half + 4.6, half + 7.5, a));
    near = mix(near, road - 0.012 * half - 0.004, apron);
  }

  /* the country: rolling paddocks, rising to foothills far from the road */
  const rolls = 2 * (fbm2(x / 430 + 1.7, r / 430 + 8.2, 4, 11) - 0.5) * 40 * smooth(30, 380, a);
  const swells = 2 * (fbm2(x / 120 + 4.1, r / 120, 4, 23) - 0.5) * 8.5 * smooth(9, 130, a);
  const lumps = 2 * (fbm2(x / 23, r / 23 + 2.2, 3, 31) - 0.5) * 1.1 * smooth(7, 40, a);
  const foot = ridge2(x / 1050 + 0.37, r / 1050 + 5.1, 5, 41) * 270 * smooth(240, 1250, a);
  let far = road * (1 - 0.5 * smooth(200, 1200, a)) + rolls + swells + lumps + foot;

  /* the cutting: the road goes through a spur, and the banks stand close on both sides */
  if (cut > 0) {
    const side = lat < 0 ? 0 : 50;
    const top = 4.6 + 2.6 * fbm2(r / 34 + side, side * 0.3, 3, 53) + 1.1 * (fbm2(r / 7 + side, 1.5, 2, 59) - 0.5);
    const bank = cut * top * smooth(half + 0.75, half + 2.6, a);
    near += bank;
    far += cut * top * (1 - smooth(60, 260, a)) * 1.25;
  }

  let h = mix(near, far, smooth(8, 85, a));

  /* the lake: a bowl below the water, a soft shore, and hills that hold it. The road keeps its own level. */
  const reach = lakeReach(x, r);
  if (reach < 2.6) {
    /* only near the water does the lake shape the ground; further off the country is its own */
    const hold = (1 - smooth(1.3, 1.75, reach)) * smooth(7.5, 22, a);
    const bowl = LAKE.level - 0.25 - 3.4 * clamp01(1 - reach * reach);
    const shore = smooth(0.94, 1.32, reach);
    const held = mix(bowl, Math.max(h, LAKE.level + 0.2 + 2.2 * smooth(1.0, 1.5, reach)), shore);
    h = mix(h, held, hold);
    /* low hills beyond the far shore, for the water to mirror */
    const beyond = smooth(PLACE.crest - 60, PLACE.crest + 140, r) * smooth(60, 240, a);
    h += 30 * smooth(1.25, 2.1, reach) * (1 - smooth(2.2, 2.6, reach)) * beyond * (0.35 + fbm2(x / 260, r / 260, 3, 67));
  }
  return h;
}

/** A place on the route as a point of the world: x, y, z. */
export function placeAt(lat: number, r: number, lift = 0): [number, number, number] {
  return [centreAt(r) + lat, groundAt(lat, r) + lift, -r];
}
