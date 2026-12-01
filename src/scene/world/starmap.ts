/*
 * The star map: where every star sits on the dome.
 *
 * It is a composed sky. The frame is the Milky Way's own (its band is the
 * dome's equator, its centre one fixed point), and Scorpius and Sagittarius
 * sit in it exactly where they are. Orion and Sirius keep their true shapes
 * and their true spacing from each other, and are set down as one piece on
 * the dark side of the band. The Hitchhiker is on no chart and is placed by
 * hand. Around them go the bright southern stars at their real places, and
 * then some thousands of fainter ones, thickest along the band.
 */
import { Matrix4, Vector3 } from "three";
import type { Quality, SkyMapInput } from "../contract";
import { RAD, bell, clamp, mulberry } from "./num";

/** Where the summer stars and the invented figure are set down, in degrees of the Milky Way's frame. */
export const COMPOSE = {
  /** Sirius: how far round the band from its centre, and how far off it. */
  sirius: { l: 333, b: -7.7 },
  /** Which way the belt of Orion lies from Sirius: 0 is straight away from the band. */
  orionTurn: 24.4,
  hitchhiker: { l: 324.5, b: -2.2, degreesPerUnit: 6.6, lean: 10 },
} as const;

/** Sky space: x toward the Milky Way's centre, y toward its north pole. Seen from inside, the figures are the right way round. */
export function galToSky(lDeg: number, bDeg: number, out = new Vector3()): Vector3 {
  const l = lDeg * RAD;
  const b = bDeg * RAD;
  return out.set(Math.cos(b) * Math.cos(l), Math.sin(b), -Math.cos(b) * Math.sin(l));
}

export function eqToSky(raHours: number, decDeg: number, out = new Vector3()): Vector3 {
  const a = raHours * 15 * RAD;
  const d = decDeg * RAD;
  const x = Math.cos(d) * Math.cos(a);
  const y = Math.cos(d) * Math.sin(a);
  const z = Math.sin(d);
  const gx = -0.0548755604 * x - 0.8734370902 * y - 0.4838350155 * z;
  const gy = 0.4941094279 * x - 0.44482963 * y + 0.7469822445 * z;
  const gz = -0.867666149 * x - 0.1980763734 * y + 0.4559837762 * z;
  return out.set(gx, gz, -gy);
}

/** At a point of the dome: the way along the band (toward the Southern Cross) and the way off it (north). */
export function bandAxes(p: Vector3): { along: Vector3; off: Vector3 } {
  const l = Math.atan2(-p.z, p.x);
  const b = Math.asin(clamp(p.y, -1, 1));
  return {
    along: new Vector3(Math.sin(l), 0, Math.cos(l)),
    off: new Vector3(-Math.sin(b) * Math.cos(l), Math.cos(b), Math.sin(b) * Math.sin(l)),
  };
}

/** The sky turns about this point: the south celestial pole. */
export const SOUTH_POLE = eqToSky(0, -90);

/* Bright stars that are in no figure, at their real places: hours, degrees, brightness, colour (0 blue-white, 1 white, 2 yellow, 3 orange). */
const REAL: [number, number, number, number][] = [
  [12.4433, -63.099, 0.77, 0], [12.7953, -59.689, 1.25, 0], [12.5194, -57.113, 1.59, 3], [12.2524, -58.749, 2.79, 0], [12.356, -60.401, 3.59, 3],
  [14.66, -60.835, -0.27, 2], [14.0637, -60.373, 0.61, 0],
  [6.3992, -52.696, -0.72, 1], [1.6286, -57.237, 0.46, 0], [22.9608, -29.622, 1.16, 1],
  [19.8464, 8.868, 0.77, 1], [19.771, 10.613, 2.72, 3], [13.4199, -11.161, 0.97, 0],
  [16.8111, -69.028, 1.92, 3], [15.9191, -63.43, 2.85, 1], [15.3152, -68.679, 2.89, 1],
  [20.4275, -56.735, 1.94, 0], [22.1372, -46.961, 1.74, 0], [22.7111, -46.885, 2.1, 3],
  [9.22, -69.717, 1.68, 1], [8.3752, -59.51, 1.86, 3], [9.2848, -59.275, 2.25, 1], [10.7159, -64.394, 2.76, 0],
  [8.1589, -47.337, 1.78, 0], [8.7451, -54.709, 1.96, 1], [9.3686, -55.011, 2.5, 0], [9.1333, -43.433, 2.21, 3], [10.7795, -49.42, 2.69, 2],
  [8.0597, -40.003, 2.25, 0],
  [14.1114, -36.37, 2.06, 3], [12.692, -48.96, 2.17, 1], [13.6648, -53.466, 2.3, 0], [14.5918, -42.158, 2.31, 0], [13.9257, -47.288, 2.55, 0],
  [12.1393, -50.722, 2.6, 0], [13.3433, -36.712, 2.75, 1],
  [14.6988, -47.388, 2.3, 0], [14.9755, -43.134, 2.68, 0], [15.5857, -41.167, 2.78, 0],
  [17.4217, -55.53, 2.85, 3], [17.5307, -49.876, 2.95, 0],
  [17.173, -15.725, 2.43, 1], [16.6193, -10.567, 2.56, 0], [17.5822, 12.56, 2.07, 1], [16.2391, -3.694, 2.74, 3],
  [15.2834, -9.383, 2.61, 0], [14.848, -16.042, 2.75, 1],
  [19.1627, -21.024, 2.89, 2], [18.2938, -36.762, 3.1, 3], [17.8308, -37.043, 3.2, 3],
  [12.6197, -69.136, 2.69, 0], [12.2634, -17.542, 2.59, 0], [12.5731, -23.397, 2.65, 2], [9.4598, -8.659, 1.98, 3],
  [22.3084, -60.26, 2.86, 3], [0.4381, -42.306, 2.39, 3], [20.6261, -47.291, 3.11, 3],
];

const TINTS: [number, number, number][] = [
  [0.74, 0.84, 1.0],
  [0.93, 0.95, 1.0],
  [1.0, 0.93, 0.78],
  [1.0, 0.74, 0.5],
];

export interface MapStar {
  /** "figure/star" for a star of a figure, "" for the rest. */
  ref: string;
  dir: Vector3;
  mag: number;
  tint: [number, number, number];
  phase: number;
}

export interface MapFigure {
  key: string;
  lead: number;
  /** Indexes into the stars. */
  stars: number[];
  lines: [number, number][];
}

export interface StarMap {
  /** Brightest first, so a cheaper sky is the same sky cut short. */
  stars: MapStar[];
  figures: MapFigure[];
  /** A star id, or a figure key, to the star's index. */
  index: Map<string, number>;
  /** A star's index to its figure's index, where it has one. */
  figureOf: Map<number, number>;
}

export const STAR_COUNT: Record<Quality, number> = { low: 9000, mid: 18000, high: 30000 };

export function buildStarMap(input: SkyMapInput | undefined, quality: Quality): StarMap {
  const rand = mulberry(20261129);
  const stars: MapStar[] = [];
  const figureStars: { figure: number; id: string; star: MapStar }[] = [];
  const figuresIn = input?.figures ?? [];

  /* The summer stars, moved as one piece. */
  const summer = figuresIn.filter((f) => f.group === "summer").flatMap((f) => f.stars.map((s) => ({ f, s })));
  const turnSummer = new Matrix4();
  if (summer.length > 1) {
    const brightest = summer.reduce((a, b) => (b.s.mag < a.s.mag ? b : a));
    const from = eqToSky(brightest.s.ra, brightest.s.dec);
    const named = summer.find((e) => e.s.id === "alnilam");
    const far =
      named ??
      summer.reduce((a, b) => (eqToSky(b.s.ra, b.s.dec).angleTo(from) > eqToSky(a.s.ra, a.s.dec).angleTo(from) ? b : a));
    const toFar = eqToSky(far.s.ra, far.s.dec);
    const t0 = toFar.clone().addScaledVector(from, -toFar.dot(from)).normalize();
    const to = galToSky(COMPOSE.sirius.l, COMPOSE.sirius.b);
    const axes = bandAxes(to);
    const turn = COMPOSE.orionTurn * RAD;
    const t1 = axes.off.clone().multiplyScalar(Math.cos(turn)).addScaledVector(axes.along, Math.sin(turn)).normalize();
    const b0 = new Matrix4().makeBasis(from, t0, from.clone().cross(t0));
    const b1 = new Matrix4().makeBasis(to, t1, to.clone().cross(t1));
    turnSummer.multiplyMatrices(b1, b0.transpose());
  }

  const hitch = galToSky(COMPOSE.hitchhiker.l, COMPOSE.hitchhiker.b);
  const hitchAxes = bandAxes(hitch);
  const lean = COMPOSE.hitchhiker.lean * RAD;
  /* The figure's own "up" and "across" on the dome. */
  const hUp = hitchAxes.along.clone().multiplyScalar(Math.cos(lean)).addScaledVector(hitchAxes.off, -Math.sin(lean)).normalize();
  const hAcross = hitch.clone().cross(hUp).normalize();

  figuresIn.forEach((f, fi) => {
    for (const s of f.stars) {
      let dir: Vector3;
      let tint: [number, number, number];
      if (f.group === "road") {
        const k = COMPOSE.hitchhiker.degreesPerUnit * RAD;
        dir = hitch.clone().addScaledVector(hAcross, Math.tan(s.ra * k)).addScaledVector(hUp, Math.tan(s.dec * k)).normalize();
        tint = [1.0, 0.94, 0.84];
      } else {
        dir = eqToSky(s.ra, s.dec);
        if (f.group === "summer") dir.applyMatrix4(turnSummer).normalize();
        tint = s.warm ? [1.0, 0.66, 0.4] : s.mag < 0 ? [0.8, 0.88, 1.0] : TINTS[rand() < 0.75 ? 0 : 1];
      }
      const star: MapStar = { ref: `${f.key}/${s.id}`, dir, mag: s.mag, tint, phase: rand() };
      stars.push(star);
      figureStars.push({ figure: fi, id: s.id, star });
    }
  });

  const tooNear = (dir: Vector3, degrees: number) => {
    const c = Math.cos(degrees * RAD);
    for (const e of figureStars) if (e.star.dir.dot(dir) > c) return true;
    return false;
  };

  for (const [ra, dec, mag, tint] of REAL) {
    const dir = eqToSky(ra, dec);
    if (tooNear(dir, 6)) continue;
    stars.push({ ref: "", dir, mag, tint: TINTS[tint], phase: rand() });
  }

  /* The faint ones. Each step fainter there are about three times as many, and they crowd toward the band. */
  const count = STAR_COUNT[quality];
  const brightEnd = 2.2;
  const faintEnd = quality === "low" ? 6.9 : quality === "mid" ? 7.5 : 8.0;
  const slope = 0.46 * Math.LN10;
  const lo = Math.exp(slope * brightEnd);
  const hi = Math.exp(slope * faintEnd);
  let made = 0;
  let guard = 0;
  while (made < count && guard++ < count * 6) {
    const mag = Math.log(lo + rand() * (hi - lo)) / slope;
    let l: number;
    let b: number;
    if (rand() < 0.42 + 0.03 * mag) {
      /* of the band: more toward the centre, within a few degrees of the mid-line */
      l = rand() < 0.45 ? bell(rand) * 95 : rand() * 360;
      const thick = 5 + 9 * rand() * rand();
      b = (rand() < 0.5 ? -1 : 1) * -Math.log(1 - rand() * 0.985) * thick;
      if (Math.abs(b) > 88) continue;
    } else {
      l = rand() * 360;
      b = Math.asin(rand() * 2 - 1) / RAD;
    }
    const dir = galToSky(l, b);
    if (mag < 3.6 && tooNear(dir, 5.5)) continue;
    const t = rand();
    const warmth = mag < 4 ? (t < 0.45 ? 0 : t < 0.7 ? 1 : t < 0.85 ? 2 : 3) : t < 0.24 ? 0 : t < 0.56 ? 1 : t < 0.83 ? 2 : 3;
    const base = TINTS[warmth];
    const j = 0.05;
    stars.push({
      ref: "",
      dir,
      mag,
      tint: [clamp(base[0] + bell(rand) * j, 0.55, 1), clamp(base[1] + bell(rand) * j, 0.55, 1), clamp(base[2] + bell(rand) * j, 0.4, 1)],
      phase: rand(),
    });
    made++;
  }

  stars.sort((a, b) => a.mag - b.mag);

  const at = new Map<MapStar, number>();
  stars.forEach((s, i) => at.set(s, i));
  const index = new Map<string, number>();
  const figureOf = new Map<number, number>();
  const figures: MapFigure[] = figuresIn.map((f, fi) => {
    const own = figureStars.filter((e) => e.figure === fi);
    const byId = new Map(own.map((e) => [e.id, at.get(e.star) as number]));
    for (const e of own) {
      const i = at.get(e.star) as number;
      figureOf.set(i, fi);
      index.set(`${f.key}/${e.id}`, i);
      if (!index.has(e.id)) index.set(e.id, i);
    }
    const lead = byId.get(f.lead) ?? (own.length ? (at.get(own[0].star) as number) : 0);
    return {
      key: f.key,
      lead,
      stars: own.map((e) => at.get(e.star) as number),
      lines: f.lines.map(([a, b]) => [byId.get(a), byId.get(b)] as [number | undefined, number | undefined]).filter((p): p is [number, number] => p[0] !== undefined && p[1] !== undefined),
    };
  });
  /* A figure's key answers with its lead star, and wins over a star of the same name (Sirius is both). */
  figures.forEach((f) => index.set(f.key, f.lead));
  return { stars, figures, index, figureOf };
}
