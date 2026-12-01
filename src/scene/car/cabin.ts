/*
 * Inside the car: the lining, two deep benches in cream leather, a dark
 * scuttle, and a small mirror. Nothing here is lit by a lamp in the scene.
 * Each point is painted, once, with the light a small tungsten lamp in the
 * roof would give it, and with the daylight that would reach it through the
 * glass; the material (materials.ts, `lit`) mixes the two.
 */

import { BufferAttribute, type BufferGeometry } from "three";
import { Soup } from "./soup";

/** The lamp in the roof, between the benches. */
export const CABIN_LAMP: [number, number, number] = [0, 1.31, 0.95];

const TUNGSTEN = [1.0, 0.74, 0.46];
const LEATHER = [0.7, 0.61, 0.49];
const CARD = [0.33, 0.265, 0.19];
const HEADLINING = [0.3, 0.27, 0.23];
const CARPET = [0.035, 0.03, 0.027];
const SCUTTLE = [0.04, 0.036, 0.033];
const PAINT = [0.2, 0.205, 0.215];

export type Finish = "leather" | "lining" | "scuttle" | "paint";

/** Paint a part for the cabin lamp (`col`) and return what daylight makes of it. */
export function paint(soup: Soup, finish: Finish): Float32Array {
  const day = new Float32Array(soup.count * 3);
  let at = 0;
  let point = 0;
  soup.paint((x, y, z, nx, ny, nz, out) => {
    const reach = soup.reach ? soup.reach[point] : 1;
    point++;
    let albedo = LEATHER;
    if (finish === "scuttle") albedo = SCUTTLE;
    else if (finish === "paint") albedo = PAINT;
    else if (finish === "lining") albedo = (ny > 0.6 && y < 0.32) || y < 0.34 ? CARPET : z < -0.28 && y < 1.08 ? SCUTTLE : y > 0.95 ? HEADLINING : CARD;

    /* the lamp: nearer is brighter, facing it is brighter, and nothing is ever quite unlit (the leather hands light on) */
    const lx = CABIN_LAMP[0] - x;
    const ly = CABIN_LAMP[1] - y;
    const lz = CABIN_LAMP[2] - z;
    const far2 = lx * lx + ly * ly + lz * lz;
    const far = Math.sqrt(far2) || 1;
    const facing = Math.max(0, ((nx * lx + ny * ly + nz * lz) / far + 0.18) / 1.18);
    const low = Math.min(1, Math.max(0, (y - 0.18) / 0.4));
    /* where the cushion meets the back, and down by the floor, less light gets in */
    const fold = finish === "leather" ? 0.55 + 0.45 * Math.min(1, Math.max(0, Math.hypot(y - 0.53, z > 0.9 ? z - 1.66 : z - 0.5) / 0.16)) : 1;
    const lamp = ((1.25 * facing) / (far2 + 0.2) + 0.05 * (0.5 + 0.5 * low)) * fold * reach;
    out[0] = albedo[0] * TUNGSTEN[0] * lamp;
    out[1] = albedo[1] * TUNGSTEN[1] * lamp;
    out[2] = albedo[2] * TUNGSTEN[2] * lamp;

    /* daylight comes in at the glass: more of it high up and facing up or out */
    const high = Math.min(1, Math.max(0, (y - 0.55) / 0.7));
    const sky = (0.1 + 0.42 * high * (0.6 + 0.4 * Math.max(0, ny))) * reach;
    day[at++] = albedo[0] * sky;
    day[at++] = albedo[1] * sky;
    day[at++] = albedo[2] * sky;
  });
  return day;
}

/** A geometry for the `lit` material: the soup, painted, with its daylight colours alongside. */
export function litGeometry(parts: ReadonlyArray<readonly [Soup, Finish]>): BufferGeometry {
  const all = new Soup();
  const days: Float32Array[] = [];
  for (const [soup, finish] of parts) {
    days.push(paint(soup, finish));
    all.append(soup);
  }
  const day = new Float32Array(all.count * 3);
  let at = 0;
  for (const d of days) {
    day.set(d, at);
    at += d.length;
  }
  const g = all.geometry();
  g.setAttribute("aDay", new BufferAttribute(day, 3));
  return g;
}

/**
 * A cushion: a box with everything rounded, so it looks sat on. `flutes`
 * presses channels into one face, the way a bench is stitched.
 */
function cushion(
  centre: [number, number, number],
  half: [number, number, number],
  lean: number,
  cells: [number, number, number],
  flutes: "top" | "front" | "none",
  square = 5,
): Soup {
  const soup = new Soup();
  soup.reach = [];
  const c = Math.cos(lean);
  const s = Math.sin(lean);
  const p = [0, 0, 0];
  const add = (qx: number, qy: number, qz: number) => {
    /* onto the rounded box |x|^k + |y|^k + |z|^k = 1 */
    const norm = Math.pow(Math.pow(Math.abs(qx), square) + Math.pow(Math.abs(qy), square) + Math.pow(Math.abs(qz), square), 1 / square);
    const ux = qx / norm;
    const uy = qy / norm;
    const uz = qz / norm;
    let nx = (Math.sign(ux) * Math.pow(Math.abs(ux), square - 1)) / half[0];
    let ny = (Math.sign(uy) * Math.pow(Math.abs(uy), square - 1)) / half[1];
    let nz = (Math.sign(uz) * Math.pow(Math.abs(uz), square - 1)) / half[2];
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl;
    ny /= nl;
    nz /= nl;
    p[0] = ux * half[0];
    p[1] = uy * half[1];
    p[2] = uz * half[2];
    /* the stitching: channels across the bench, pressed into the face that is sat on or leant on */
    const face = flutes === "top" ? ny : flutes === "front" ? -nz : 0;
    let reach = 1;
    if (face > 0.5) {
      const edge = Math.min(1, (1 - Math.abs(ux)) / 0.12) * Math.min(1, (1 - Math.abs(flutes === "top" ? uz : uy)) / 0.25);
      const wave = 0.5 - 0.5 * Math.cos((p[0] / 0.185) * Math.PI * 2);
      const press = 0.016 * (1 - Math.pow(wave, 0.6)) * Math.max(0, edge) * (face - 0.5) * 2;
      p[0] -= nx * press;
      p[1] -= ny * press;
      p[2] -= nz * press;
      reach = 1 - 34 * press;
      /* lean the normal into the channel so it shades */
      nx += 0.5 * Math.sin((p[0] / 0.185) * Math.PI * 2) * Math.max(0, edge) * (face - 0.5) * 2 * 0.7;
      const l2 = Math.hypot(nx, ny, nz) || 1;
      nx /= l2;
      ny /= l2;
      nz /= l2;
    }
    /* lean about the x axis, then set in place */
    const y = p[1] * c - p[2] * s;
    const z = p[1] * s + p[2] * c;
    const my = ny * c - nz * s;
    const mz = ny * s + nz * c;
    soup.reach!.push(reach);
    return soup.add(p[0] + centre[0], y + centre[1], z + centre[2], nx, my, mz);
  };
  /* six faces of a box, each a grid */
  const faces: [number, number, number, number][] = [
    [0, 1, 2, 1],
    [0, 1, 2, -1],
    [1, 2, 0, 1],
    [1, 2, 0, -1],
    [2, 0, 1, 1],
    [2, 0, 1, -1],
  ];
  for (const [ua, va, wa, sign] of faces) {
    const nu = cells[ua];
    const nv = cells[va];
    const rows: number[][] = [];
    for (let j = 0; j <= nv; j++) {
      const row: number[] = [];
      for (let i = 0; i <= nu; i++) {
        const q = [0, 0, 0];
        q[ua] = (i / nu) * 2 - 1;
        q[va] = (j / nv) * 2 - 1;
        q[wa] = sign;
        row.push(add(q[0], q[1], q[2]));
      }
      rows.push(row);
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        soup.face(rows[j][i], rows[j][i + 1], rows[j + 1][i + 1]);
        soup.face(rows[j][i], rows[j + 1][i + 1], rows[j + 1][i]);
      }
    }
  }
  return soup;
}

export interface Seats {
  leather: Soup;
  scuttle: Soup;
  /** The armrest on the inside of the rear-left door, where it hangs when the door is shut. */
  doorRest: Soup;
}

export function buildSeats(detail: number): Seats {
  const fine = (n: number) => Math.max(2, Math.round(n * detail));
  const stitch = detail > 0.45;
  const leather = new Soup();
  /* the rear bench: deep, and leant well back */
  leather.append(cushion([0, 0.43, 1.3], [0.76, 0.115, 0.35], 0.07, [fine(56), fine(3), fine(8)], stitch ? "top" : "none"));
  leather.append(cushion([0, 0.83, 1.75], [0.76, 0.35, 0.095], 0.3, [fine(56), fine(8), fine(3)], stitch ? "front" : "none"));
  leather.append(cushion([0, 0.6, 1.38], [0.085, 0.07, 0.24], 0.05, [fine(6), fine(4), fine(8)], "none", 3.5));
  /* the front bench */
  leather.append(cushion([0, 0.43, 0.2], [0.74, 0.1, 0.28], 0.06, [fine(48), fine(3), fine(6)], stitch ? "top" : "none"));
  leather.append(cushion([0, 0.8, 0.56], [0.74, 0.31, 0.075], 0.22, [fine(48), fine(7), fine(3)], stitch ? "front" : "none"));
  /* the scuttle: a dark padded roll under the windscreen */
  const scuttle = cushion([0, 0.9, -0.36], [0.52, 0.07, 0.13], 0.06, [fine(16), fine(3), fine(5)], "none", 4);
  const doorRest = cushion([-0.865, 0.67, 0.96], [0.045, 0.04, 0.3], 0, [fine(4), fine(4), fine(10)], "none", 3.5);
  return { leather, scuttle, doorRest };
}

/** Where the mirror hangs, and where the one star in it is. */
/*
 * For now both are set above the top of the ride view, out of sight. So close to the eye the mirror read as a
 * black slab against the dawn sky, however slim it was made. It can come back down (y of about 1.334) once it
 * has glass that carries the sky.
 */
export const MIRROR: [number, number, number] = [-0.19, 1.66, -0.15];
export const MIRROR_STAR: [number, number, number] = [-0.17, 1.661, -0.141];

/** The mirror: a small, slim dark glass on a short stub from the windscreen. It faces the cabin. */
export function buildMirror(): Soup {
  const soup = new Soup();
  const [mx, my, mz] = MIRROR;
  soup.append(cushion([mx, my, mz], [0.04, 0.0095, 0.006], -0.1, [8, 3, 2], "none", 6));
  soup.append(cushion([mx, my + 0.014, mz - 0.01], [0.006, 0.008, 0.006], -0.3, [2, 2, 2], "none", 4));
  return soup;
}

/** A line of points swept into a thin round rail. */
function rail(points: [number, number, number][], radius: number): Soup {
  const soup = new Soup();
  const sides = 6;
  for (let i = 0; i < points.length; i++) {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(points.length - 1, i + 1)];
    /* the rail runs across the car, so its rings stand in planes that hold the up and the fore-and-aft directions */
    let tx = b[0] - a[0];
    let ty = b[1] - a[1];
    let tz = b[2] - a[2];
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl;
    ty /= tl;
    tz /= tl;
    /* two directions across the rail */
    let ux = -ty;
    let uy = tx;
    let uz = 0;
    const ul = Math.hypot(ux, uy, uz) || 1;
    ux /= ul;
    uy /= ul;
    uz /= ul;
    const vx = ty * uz - tz * uy;
    const vy = tz * ux - tx * uz;
    const vz = tx * uy - ty * ux;
    for (let s = 0; s < sides; s++) {
      const ang = (s / sides) * Math.PI * 2;
      const c = Math.cos(ang);
      const sn = Math.sin(ang);
      const nx = ux * c + vx * sn;
      const ny = uy * c + vy * sn;
      const nz = uz * c + vz * sn;
      soup.add(points[i][0] + nx * radius, points[i][1] + ny * radius, points[i][2] + nz * radius, nx, ny, nz);
    }
  }
  for (let i = 0; i < points.length - 1; i++) {
    for (let s = 0; s < sides; s++) {
      const a = i * sides + s;
      const b = i * sides + ((s + 1) % sides);
      soup.face(a, b, b + sides);
      soup.face(a, b + sides, a + sides);
    }
  }
  return soup;
}

/**
 * The header rail: a thin soft-black edge where the lining stops above the
 * windscreen. `edge(x)` gives the point on that edge at x.
 */
export function buildHeader(edge: (x: number) => [number, number, number]): Soup {
  const points: [number, number, number][] = [];
  for (let k = 0; k <= 28; k++) points.push(edge(-0.66 + (1.32 * k) / 28));
  return rail(points, 0.008);
}

/**
 * The instruments: no dials and no figures, only their glow, low on the
 * scuttle on the driver's side and spilling a little over its top. Colour is brightness.
 */
export function buildInstruments(): Soup {
  const soup = new Soup();
  soup.col = [];
  const sheet = (corner: [number, number, number], across: [number, number, number], up: [number, number, number], n: [number, number, number], peak: number) => {
    const NU = 10;
    const NV = 4;
    const base = soup.count;
    for (let j = 0; j <= NV; j++) {
      for (let i = 0; i <= NU; i++) {
        const u = i / NU;
        const v = j / NV;
        soup.add(corner[0] + across[0] * u + up[0] * v, corner[1] + across[1] * u + up[1] * v, corner[2] + across[2] * u + up[2] * v, n[0], n[1], n[2]);
        const fall = Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
        const level = peak * fall * fall;
        soup.col!.push(level, level * 0.62, level * 0.3);
      }
    }
    for (let j = 0; j < NV; j++) {
      for (let i = 0; i < NU; i++) {
        const a = base + j * (NU + 1) + i;
        soup.face(a, a + 1, a + NU + 2);
        soup.face(a, a + NU + 2, a + NU + 1);
      }
    }
  };
  /* the face of the scuttle, toward the cabin */
  sheet([0.02, 0.8, -0.2], [0.72, 0, 0], [0, 0.17, 0], [0, 0, 1], 1);
  /* its top, where a little of the glow lies */
  sheet([-0.5, 0.975, -0.47], [1.25, 0, 0], [0, 0, 0.26], [0, 1, 0], 0.5);
  return soup;
}
