/*
 * From star positions to places on the screen.
 *
 * Each group of figures (the summer stars: Orion and Sirius; the winter stars:
 * Scorpius and Sagittarius) is flattened about its own middle, which keeps the
 * true shape of every figure and the true spacing between the figures in a
 * group. South is at the top and east on the right, as the sky stands for
 * someone in New Zealand looking north.
 *
 * A group may then be turned as a whole. The real sky turns through the night,
 * so a figure has no single "right way up"; turning a group changes nothing
 * about its shape.
 */
import type { Figure } from "@/data/sky";

const RAD = Math.PI / 180;

export interface Placed {
  figure: string;
  id: string;
  name?: string;
  mag: number;
  warm: boolean;
  /** Across and down from the middle of its group, in degrees of sky. */
  x: number;
  y: number;
}

export interface GroupMap {
  key: Figure["group"];
  stars: Placed[];
}

/** The middle of each group: right ascension in hours, declination in degrees. */
const MIDDLE: Record<"summer" | "winter", { ra: number; dec: number }> = {
  summer: { ra: 6.2, dec: -10.5 },
  winter: { ra: 17.55, dec: -31.5 },
};

/** The centre of the Milky Way, which sits between the scorpion's sting and the teapot's spout. */
export const GALACTIC_CENTRE = { ra: 17.7611, dec: -29.0078 };
/** A second point along the Milky Way (thirty degrees further on, towards Aquila), to give the band its direction. */
const ALONG_THE_BAND = { ra: 18.77, dec: -2.6 };

function flatten(ra: number, dec: number, mid: { ra: number; dec: number }) {
  const a = (ra - mid.ra) * 15 * RAD;
  const d = dec * RAD;
  const d0 = mid.dec * RAD;
  const cosc = Math.sin(d0) * Math.sin(d) + Math.cos(d0) * Math.cos(d) * Math.cos(a);
  const east = (Math.cos(d) * Math.sin(a)) / cosc;
  const north = (Math.cos(d0) * Math.sin(d) - Math.sin(d0) * Math.cos(d) * Math.cos(a)) / cosc;
  /* South up, east right: across is east, down is north. */
  return { x: east / RAD, y: north / RAD };
}

export function mapGroups(figures: Figure[]): GroupMap[] {
  const groups: GroupMap[] = [];
  for (const key of ["summer", "winter", "road"] as const) {
    const stars: Placed[] = [];
    for (const figure of figures) {
      if (figure.group !== key) continue;
      for (const s of figure.stars) {
        const at = key === "road" ? { x: s.ra, y: -s.dec } : flatten(s.ra, s.dec, MIDDLE[key]);
        stars.push({ figure: figure.key, id: s.id, name: s.name, mag: s.mag, warm: !!s.warm, x: at.x, y: at.y });
      }
    }
    groups.push({ key, stars });
  }
  return groups;
}

/** Where the Milky Way's centre sits in the winter group, and which way the band runs, before the group is turned. */
export function milkyWayInWinter(): { x: number; y: number; angle: number } {
  const c = flatten(GALACTIC_CENTRE.ra, GALACTIC_CENTRE.dec, MIDDLE.winter);
  const p = flatten(ALONG_THE_BAND.ra, ALONG_THE_BAND.dec, MIDDLE.winter);
  return { x: c.x, y: c.y, angle: Math.atan2(p.y - c.y, p.x - c.x) };
}

/** How a group is put on the screen: where its middle goes, how many pixels to a degree, and how far it is turned. */
export interface Placement {
  cx: number;
  cy: number;
  scale: number;
  turn: number;
}

export function place(x: number, y: number, p: Placement): { x: number; y: number } {
  const c = Math.cos(p.turn);
  const s = Math.sin(p.turn);
  return { x: p.cx + (x * c - y * s) * p.scale, y: p.cy + (x * s + y * c) * p.scale };
}
