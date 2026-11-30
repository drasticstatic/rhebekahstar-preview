/*
 * What the car leaves on the road: the soft dark under it, and the light that
 * spills from the open door. Both are thin sheets the car owns, a few
 * millimetres above y = 0, so they show on any road the scene lays down,
 * whatever it is made of.
 *
 * The door light is worked out, not painted: a small lamp in the roof, seen
 * from each spot on the road through the doorway, past the seat and the open
 * door. That gives its shape and its soft edge. The edge is then split into
 * the spectrum, the way light through a prism has a coloured edge.
 */

import { AdditiveBlending, DataTexture, Group, LinearFilter, Mesh, MeshBasicMaterial, PlaneGeometry, RGBAFormat, SRGBColorSpace, UnsignedByteType } from "three";
import type { Form } from "./form";
import { SIZE } from "./form";

/** The spectrum: light only, never paint. */
const SPECTRUM = ["#ff6b87", "#ffb454", "#f6ef7a", "#62e3a4", "#5cc8ff", "#b391ff"];

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const toSrgb = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
const hex = (h: string) => [1, 3, 5].map((i) => toLinear(parseInt(h.slice(i, i + 2), 16) / 255));

export const POOL = { x0: -3.95, x1: -0.93, z0: -1.0, z1: 2.9 };
/** Where the open door stands: the angle it swings to. */
export const DOOR_SWING = (70 * Math.PI) / 180;

export interface DoorLight {
  hinge: [number, number, number];
  /** The top of the doorway at z. */
  rail(z: number): number;
}

/*
 * The pool is the doorway, laid down on the road: its near edge along the
 * sill, its sides opening out, its far edge where the top of the doorway
 * falls. (A lamp in a roof this low would throw the top of the doorway many
 * metres away, so the pool is drawn as from a lamp held higher: what is kept
 * is the door's shape.) The open door stands in the light and cuts its own
 * corner out of it.
 */
function doorPool(d: DoorLight): DataTexture {
  const NX = 256;
  const NZ = 330;
  const field = new Float32Array(NX * NZ);
  const xa = d.hinge[0];
  const zFront = SIZE.pillarZ + 0.012;
  const zRear = SIZE.doorRearZ;
  const zMid = (zFront + zRear) / 2;
  const sill = 0.24;
  const LAMP: [number, number, number] = [0.3, 2.25, zMid];
  /* the open door, seen from above: from the hinge out to its front edge */
  const ex = -Math.sin(DOOR_SWING);
  const ez = -Math.cos(DOOR_SWING);
  const doorLong = zRear - zFront;

  /* the lamp is a small disc, so the edges of the pool are soft, and softer the further they fall */
  const lamps: [number, number][] = [];
  for (let k = 0; k < 12; k++) {
    const r = 0.05 * Math.sqrt((k + 0.5) / 12);
    const a = k * 2.399963;
    lamps.push([r * Math.cos(a), r * Math.sin(a)]);
  }

  let brightest = 0;
  for (let j = 0; j < NZ; j++) {
    const gz = POOL.z1 - ((j + 0.5) / NZ) * (POOL.z1 - POOL.z0);
    for (let i = 0; i < NX; i++) {
      const gx = POOL.x0 + ((i + 0.5) / NX) * (POOL.x1 - POOL.x0);
      let sum = 0;
      for (const [ox, oz] of lamps) {
        const lx = LAMP[0] + ox;
        const ly = LAMP[1];
        const lz = LAMP[2] + oz;
        const dx = gx - lx;
        const dz = gz - lz;
        /* through the doorway? */
        const t = (xa - lx) / dx;
        const ya = ly * (1 - t);
        const za = lz + dz * t;
        if (za < zFront || za > zRear || ya < sill || ya > d.rail(za) + 0.02) continue;
        /* past the open door, which stops the light */
        let through = 1;
        const ax = gx - xa;
        const az = gz - za;
        const det = ax * -ez - az * -ex;
        if (Math.abs(det) > 1e-9) {
          const hx = d.hinge[0] - xa;
          const hz = d.hinge[2] - za;
          const u = (hx * -ez - hz * -ex) / det;
          const w = (ax * hz - az * hx) / det;
          if (u > 0 && u < 1 && w > 0 && w < doorLong + 0.6) through = 0;
        }
        /* brightest by the sill, and still there at the far edge */
        const out = (xa - gx) / 2.3;
        sum += through / (1 + out * out);
      }
      const v = sum / lamps.length;
      field[j * NX + i] = v;
      if (v > brightest) brightest = v;
    }
  }

  const sample = (x: number, z: number) => {
    const fi = ((x - POOL.x0) / (POOL.x1 - POOL.x0)) * NX - 0.5;
    const fj = ((POOL.z1 - z) / (POOL.z1 - POOL.z0)) * NZ - 0.5;
    if (fi < 0 || fj < 0 || fi > NX - 1 || fj > NZ - 1) return 0;
    const i0 = Math.floor(fi);
    const j0 = Math.floor(fj);
    const i1 = Math.min(NX - 1, i0 + 1);
    const j1 = Math.min(NZ - 1, j0 + 1);
    const tx = fi - i0;
    const tz = fj - j0;
    return (field[j0 * NX + i0] * (1 - tx) + field[j0 * NX + i1] * tx) * (1 - tz) + (field[j1 * NX + i0] * (1 - tx) + field[j1 * NX + i1] * tx) * tz;
  };

  /*
   * The prism: each colour of the spectrum falls a little further out than the
   * last. Inside the pool they add up to white; at its edges, and most at the
   * far edge, they part into a thin fringe.
   */
  const colours = SPECTRUM.map(hex);
  const whole = [0, 1, 2].map((c) => colours.reduce((s, k) => s + k[c], 0));
  const warm = [1.0, 0.8, 0.54];
  /* they part from a point inside the car, so the near edge has its fringe too: violet by the sill, red at the far edge */
  const ox = xa + 0.6;
  const data = new Uint8Array(NX * NZ * 4);
  let seed = 9173;
  for (let j = 0; j < NZ; j++) {
    const gz = POOL.z1 - ((j + 0.5) / NZ) * (POOL.z1 - POOL.z0);
    for (let i = 0; i < NX; i++) {
      const gx = POOL.x0 + ((i + 0.5) / NX) * (POOL.x1 - POOL.x0);
      const rgb = [0, 0, 0];
      for (let k = 0; k < colours.length; k++) {
        const scale = 1 - (k - 2.5) * 0.011;
        const v = sample(ox + (gx - ox) / scale, zMid + (gz - zMid) / scale);
        for (let c = 0; c < 3; c++) rgb[c] += (colours[k][c] / whole[c]) * v;
      }
      /* where the colours have parted, let them show */
      const mean = (rgb[0] + rgb[1] + rgb[2]) / 3;
      for (let c = 0; c < 3; c++) rgb[c] = Math.max(0, mean + (rgb[c] - mean) * 2.4);
      /* the road is not smooth: the light sits in its grain */
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const grain = 0.88 + 0.24 * (seed / 4294967296);
      /* fade at the far edges of the sheet so it has no border */
      const edge = Math.min(1, (gx - POOL.x0) / 0.25) * Math.min(1, (gz - POOL.z0) / 0.25, (POOL.z1 - gz) / 0.25);
      const at = (j * NX + i) * 4;
      for (let c = 0; c < 3; c++) {
        const lin = Math.min(1, (rgb[c] * warm[c] * grain * Math.max(0, edge)) / brightest);
        data[at + c] = Math.round(255 * toSrgb(lin));
      }
      data[at + 3] = 255;
    }
  }
  const tex = new DataTexture(data, NX, NZ, RGBAFormat, UnsignedByteType);
  tex.colorSpace = SRGBColorSpace;
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

const SHADE = { x0: -1.7, x1: 1.7, z0: -4.2, z1: 3.9 };

function underShadow(form: Form): DataTexture {
  const NX = 102;
  const NZ = 243;
  const cell = (SHADE.x1 - SHADE.x0) / NX;
  let body: Float32Array = new Float32Array(NX * NZ);
  let tyres: Float32Array = new Float32Array(NX * NZ);
  for (let j = 0; j < NZ; j++) {
    const z = SHADE.z1 - ((j + 0.5) / NZ) * (SHADE.z1 - SHADE.z0);
    const half = z > SIZE.noseZ + 0.02 && z < SIZE.tailZ - 0.02 ? Math.max(form.halfWidth(z, 0.42), form.halfWidth(z, 0.7)) : 0;
    for (let i = 0; i < NX; i++) {
      const x = SHADE.x0 + (i + 0.5) * cell;
      if (Math.abs(x) < half) body[j * NX + i] = 1;
      for (const wz of [SIZE.frontAxleZ, SIZE.rearAxleZ]) {
        if (Math.abs(Math.abs(x) - SIZE.trackHalf) < SIZE.tyreWidth / 2 && Math.abs(z - wz) < 0.11) tyres[j * NX + i] = 1;
      }
    }
  }
  const blur = (src: Float32Array, r: number, passes: number): Float32Array => {
    let a: Float32Array = src;
    let b: Float32Array = new Float32Array(NX * NZ);
    for (let pass = 0; pass < passes; pass++) {
      for (let j = 0; j < NZ; j++) {
        for (let i = 0; i < NX; i++) {
          let s = 0;
          for (let k = -r; k <= r; k++) s += a[j * NX + Math.max(0, Math.min(NX - 1, i + k))];
          b[j * NX + i] = s / (2 * r + 1);
        }
      }
      [a, b] = [b, a];
      for (let j = 0; j < NZ; j++) {
        for (let i = 0; i < NX; i++) {
          let s = 0;
          for (let k = -r; k <= r; k++) s += a[Math.max(0, Math.min(NZ - 1, j + k)) * NX + i];
          b[j * NX + i] = s / (2 * r + 1);
        }
      }
      [a, b] = [b, a];
    }
    return a;
  };
  body = blur(body, 4, 3);
  tyres = blur(tyres, 1, 2);
  const data = new Uint8Array(NX * NZ * 4);
  for (let k = 0; k < NX * NZ; k++) {
    const under = Math.min(1, body[k] * 1.08);
    const a = Math.max(0.86 * under * under * (3 - 2 * under), 0.97 * Math.min(1, tyres[k] * 1.5));
    data[k * 4 + 3] = Math.round(255 * a);
  }
  const tex = new DataTexture(data, NX, NZ, RGBAFormat, UnsignedByteType);
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export interface OnTheRoad {
  group: Group;
  pool: DataTexture;
  /** x, z, 1/width, 1/depth of the pool, for the silver to mirror it. */
  poolBox: [number, number, number, number];
  light: MeshBasicMaterial;
  shadow: MeshBasicMaterial;
  dispose(): void;
}

export function buildOnTheRoad(form: Form, door: DoorLight): OnTheRoad {
  const group = new Group();
  group.name = "on-the-road";

  const shadowMap = underShadow(form);
  const shadow = new MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const shadowSheet = new PlaneGeometry(SHADE.x1 - SHADE.x0, SHADE.z1 - SHADE.z0);
  shadowSheet.rotateX(-Math.PI / 2);
  const dark = new Mesh(shadowSheet, shadow);
  dark.name = "contact-shadow";
  dark.position.set((SHADE.x0 + SHADE.x1) / 2, 0.004, (SHADE.z0 + SHADE.z1) / 2);
  dark.renderOrder = -3;
  group.add(dark);

  const pool = doorPool(door);
  const light = new MeshBasicMaterial({ map: pool, transparent: true, blending: AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  light.color.setScalar(0);
  const poolSheet = new PlaneGeometry(POOL.x1 - POOL.x0, POOL.z1 - POOL.z0);
  poolSheet.rotateX(-Math.PI / 2);
  const bright = new Mesh(poolSheet, light);
  bright.name = "door-light";
  bright.position.set((POOL.x0 + POOL.x1) / 2, 0.007, (POOL.z0 + POOL.z1) / 2);
  bright.renderOrder = -2;
  group.add(bright);

  return {
    group,
    pool,
    poolBox: [POOL.x0, POOL.z1, 1 / (POOL.x1 - POOL.x0), -1 / (POOL.z1 - POOL.z0)],
    light,
    shadow,
    dispose() {
      shadowMap.dispose();
      pool.dispose();
      shadowSheet.dispose();
      poolSheet.dispose();
      shadow.dispose();
      light.dispose();
    },
  };
}
