/*
 * What grows beside the road, built leaf by leaf from sums (no model files):
 *
 *   cabbage tree  a bare trunk, often forked, each head a ball of sword leaves
 *   tree fern     a dark trunk under an umbrella of arching fronds
 *   flax          a fan of long stiff blades with tall flower stalks
 *
 * At night they are mostly shapes against the sky, so the outline is what is
 * built with care. The lamps pick them out as the car goes by.
 */
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from "three";
import type { Quality } from "../contract";
import { ROAD } from "../contract";
import { LIGHT_GLSL, SKY_GLSL, type Shared } from "./glsl";
import { landUniforms } from "./land";
import { TAU, mulberry } from "./num";
import { LAKE, PLACE, centreAt, cuttingAt, groundAt, lakeReach } from "./route";

type Rand = () => number;

/** Collects triangles. Each corner carries a soft normal and whether it is bark (0) or leaf (1), and how far out the leaf it is. */
class Mould {
  readonly position: number[] = [];
  readonly normal: number[] = [];
  readonly leaf: number[] = [];
  corner(p: Vector3, n: Vector3, kind: number, tip: number) {
    this.position.push(p.x, p.y, p.z);
    this.normal.push(n.x, n.y, n.z);
    this.leaf.push(kind, tip);
  }
  tri(a: Vector3, b: Vector3, c: Vector3, n: Vector3, kind: number, ta: number, tb: number, tc: number) {
    this.corner(a, n, kind, ta);
    this.corner(b, n, kind, tb);
    this.corner(c, n, kind, tc);
  }
  /** A limb: a tapering tube between two points. */
  limb(from: Vector3, to: Vector3, r0: number, r1: number, sides = 6) {
    const axis = to.clone().sub(from).normalize();
    const ref = Math.abs(axis.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0);
    const u = ref.clone().cross(axis).normalize();
    const v = axis.clone().cross(u);
    for (let i = 0; i < sides; i++) {
      const a0 = (i / sides) * TAU;
      const a1 = ((i + 1) / sides) * TAU;
      const n0 = u.clone().multiplyScalar(Math.cos(a0)).addScaledVector(v, Math.sin(a0));
      const n1 = u.clone().multiplyScalar(Math.cos(a1)).addScaledVector(v, Math.sin(a1));
      const p00 = from.clone().addScaledVector(n0, r0);
      const p01 = from.clone().addScaledVector(n1, r0);
      const p10 = to.clone().addScaledVector(n0, r1);
      const p11 = to.clone().addScaledVector(n1, r1);
      this.corner(p00, n0, 0, 0);
      this.corner(p01, n1, 0, 0);
      this.corner(p10, n0, 0, 0);
      this.corner(p01, n1, 0, 0);
      this.corner(p11, n1, 0, 0);
      this.corner(p10, n0, 0, 0);
    }
  }
  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(this.position), 3));
    g.setAttribute("normal", new BufferAttribute(new Float32Array(this.normal), 3));
    g.setAttribute("aLeaf", new BufferAttribute(new Float32Array(this.leaf), 2));
    return g;
  }
}

const UP = new Vector3(0, 1, 0);

/** A ball of sword leaves at the end of a limb. */
function head(m: Mould, at: Vector3, axis: Vector3, rand: Rand, size: number) {
  const ref = Math.abs(axis.y) > 0.9 ? new Vector3(1, 0, 0) : UP;
  const u = ref.clone().cross(axis).normalize();
  const v = axis.clone().cross(u);
  const blades = 54;
  for (let i = 0; i < blades; i++) {
    /* most leaves stand up and out; the old ones hang */
    const spread = Math.acos(1 - 1.82 * Math.pow(rand(), 0.85));
    const round = rand() * TAU;
    const dir = axis
      .clone()
      .multiplyScalar(Math.cos(spread))
      .addScaledVector(u, Math.sin(spread) * Math.cos(round))
      .addScaledVector(v, Math.sin(spread) * Math.sin(round))
      .normalize();
    const hang = Math.max(0, spread - 1.0) * 0.5 + 0.12;
    const length = size * (0.62 + rand() * 0.5) * (spread < 0.5 ? 0.8 : 1);
    const wide = dir.clone().cross(new Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5)).normalize().multiplyScalar(0.036 * size);
    const base = at.clone().addScaledVector(dir, 0.04);
    const mid = at.clone().addScaledVector(dir, length * 0.56).addScaledVector(UP, -hang * length * 0.16);
    const tip = at.clone().addScaledVector(dir, length).addScaledVector(UP, -hang * length * 0.6);
    const n = dir.clone().multiplyScalar(0.8).addScaledVector(UP, 0.4).normalize();
    const b0 = base.clone().sub(wide);
    const b1 = base.clone().add(wide);
    const m0 = mid.clone().addScaledVector(wide, -0.8);
    const m1 = mid.clone().addScaledVector(wide, 0.8);
    m.tri(b0, b1, m1, n, 1, 0, 0, 0.55);
    m.tri(b0, m1, m0, n, 1, 0, 0.55, 0.55);
    m.tri(m0, m1, tip, n, 1, 0.55, 0.55, 1);
  }
}

function cabbageTree(rand: Rand): BufferGeometry {
  const m = new Mould();
  const tall = 4.4 + rand() * 3.2;
  const heads = rand() < 0.3 ? 1 : 2 + Math.floor(rand() * 3);
  const forkAt = heads === 1 ? tall : tall * (0.5 + rand() * 0.18);
  const lean = new Vector3((rand() - 0.5) * 0.5, 0, (rand() - 0.5) * 0.5);
  const waist = new Vector3(lean.x * 0.5, forkAt * 0.5, lean.z * 0.5).add(new Vector3((rand() - 0.5) * 0.25, 0, (rand() - 0.5) * 0.25));
  const fork = new Vector3(lean.x, forkAt, lean.z);
  m.limb(new Vector3(0, -0.2, 0), waist, 0.2, 0.15);
  m.limb(waist, fork, 0.15, 0.125);
  if (heads === 1) {
    head(m, fork, UP, rand, 1.05);
  } else {
    const start = rand() * TAU;
    for (let i = 0; i < heads; i++) {
      const round = start + (i / heads) * TAU + (rand() - 0.5) * 0.7;
      const out = 0.55 + rand() * 0.75;
      const rise = 1.0 + rand() * 1.3;
      const elbow = fork.clone().add(new Vector3(Math.cos(round) * out * 0.65, rise * 0.4, Math.sin(round) * out * 0.65));
      const end = fork.clone().add(new Vector3(Math.cos(round) * out, rise, Math.sin(round) * out));
      m.limb(fork, elbow, 0.105, 0.085, 5);
      m.limb(elbow, end, 0.085, 0.07, 5);
      head(m, end, end.clone().sub(elbow).normalize(), rand, 0.9 + rand() * 0.2);
    }
  }
  return m.build();
}

function treeFern(rand: Rand): BufferGeometry {
  const m = new Mould();
  const tall = 2.4 + rand() * 3.0;
  const lean = new Vector3((rand() - 0.5) * 0.5, 0, (rand() - 0.5) * 0.5);
  const waist = new Vector3(lean.x * 0.4, tall * 0.5, lean.z * 0.4);
  const top = new Vector3(lean.x, tall, lean.z);
  m.limb(new Vector3(0, -0.2, 0), waist, 0.2, 0.16, 7);
  m.limb(waist, top, 0.16, 0.14, 7);
  const fronds = 14 + Math.floor(rand() * 5);
  const frond = (round: number, lift: number, length: number, droop: number, dead: boolean) => {
    const steps = 8;
    const side = new Vector3(-Math.sin(round), 0, Math.cos(round));
    let p = top.clone();
    for (let k = 0; k < steps; k++) {
      const t0 = k / steps;
      const t1 = (k + 1) / steps;
      const e = lift - droop * Math.pow((t0 + t1) / 2, 1.25);
      const dir = new Vector3(Math.cos(e) * Math.cos(round), Math.sin(e), Math.cos(e) * Math.sin(round));
      const q = p.clone().addScaledVector(dir, length / steps);
      const n = UP.clone().multiplyScalar(0.75).addScaledVector(dir, 0.35).normalize();
      const kind = dead ? 0.35 : 1;
      /* the stem of the frond */
      const w = 0.016 * (1 - t0 * 0.6);
      m.tri(p.clone().addScaledVector(side, -w), p.clone().addScaledVector(side, w), q.clone().addScaledVector(side, w * 0.7), n, kind, t0, t0, t1);
      /* leaflets either side, longest a third of the way out, each a little swept and a little hung */
      for (const f of [0.25, 0.75]) {
        const t = t0 + (t1 - t0) * f;
        const reach = 0.56 * Math.pow(Math.sin(Math.PI * (0.07 + 0.93 * t)), 0.7) * (1 - 0.3 * t) * (length / 2.6);
        const c = p.clone().lerp(q, f);
        for (const s of [-1, 1]) {
          const end = c.clone().addScaledVector(side, s * reach).addScaledVector(dir, reach * 0.3).addScaledVector(UP, -reach * 0.2);
          m.tri(c.clone().addScaledVector(dir, -0.085), c.clone().addScaledVector(dir, 0.085), end, n, kind, t, t, 1);
        }
      }
      p = q;
    }
  };
  for (let i = 0; i < fronds; i++) {
    frond((i / fronds) * TAU + (rand() - 0.5) * 0.4, 0.5 + rand() * 0.55, 2.1 + rand() * 1.1, 1.25 + rand() * 0.45, false);
  }
  /* last year's fronds hang down the trunk */
  for (let i = 0; i < 5; i++) frond(rand() * TAU, -0.9 - rand() * 0.3, 1.1 + rand() * 0.6, 0.5, true);
  return m.build();
}

function flaxBush(rand: Rand): BufferGeometry {
  const m = new Mould();
  const blades = 30 + Math.floor(rand() * 14);
  for (let i = 0; i < blades; i++) {
    const round = rand() * TAU;
    let lean = 0.06 + Math.pow(rand(), 1.3) * 0.85;
    const length = 1.25 + rand() * 1.15;
    const out = new Vector3(Math.cos(round), 0, Math.sin(round));
    const wide = new Vector3(-Math.sin(round), 0, Math.cos(round));
    let p = out.clone().multiplyScalar(0.08 + rand() * 0.12);
    const widths = [0.05, 0.043, 0.03, 0];
    for (let k = 0; k < 3; k++) {
      const dir = out.clone().multiplyScalar(Math.sin(lean)).addScaledVector(UP, Math.cos(lean));
      const q = p.clone().addScaledVector(dir, length / 3);
      const n = out.clone().multiplyScalar(0.6).addScaledVector(UP, 0.6).normalize();
      const a0 = p.clone().addScaledVector(wide, -widths[k]);
      const a1 = p.clone().addScaledVector(wide, widths[k]);
      const b0 = q.clone().addScaledVector(wide, -widths[k + 1]);
      const b1 = q.clone().addScaledVector(wide, widths[k + 1]);
      m.tri(a0, a1, b1, n, 1, k / 3, k / 3, (k + 1) / 3);
      if (k < 2) m.tri(a0, b1, b0, n, 1, k / 3, (k + 1) / 3, (k + 1) / 3);
      p = q;
      lean += 0.1 + rand() * 0.3 * (lean + 0.2);
    }
  }
  /* flower stalks, taller than the leaves, with their pods */
  const stalks = 1 + Math.floor(rand() * 3);
  for (let i = 0; i < stalks; i++) {
    const round = rand() * TAU;
    const lean = rand() * 0.22;
    const tall = 2.7 + rand() * 0.9;
    const dir = new Vector3(Math.cos(round) * Math.sin(lean), Math.cos(lean), Math.sin(round) * Math.sin(lean));
    const foot = new Vector3(0, 0, 0);
    const tip = dir.clone().multiplyScalar(tall);
    m.limb(foot, tip, 0.016, 0.008, 4);
    for (let k = 0; k < 7; k++) {
      const c = dir.clone().multiplyScalar(tall * (0.62 + 0.05 * k));
      const s = k % 2 === 0 ? 1 : -1;
      const reach = new Vector3(-Math.sin(round) * s, 0.35, Math.cos(round) * s).multiplyScalar(0.3 - k * 0.022);
      m.tri(c, c.clone().addScaledVector(dir, 0.09), c.clone().add(reach), UP, 0.35, 0, 0, 1);
    }
  }
  return m.build();
}

/** A tuft of tussock grass: a crowd of thin blades from one foot, upright in the middle and falling over at the edge. It is what the lamps find on the verge. */
function tussock(rand: Rand): BufferGeometry {
  const m = new Mould();
  const blades = 22;
  for (let i = 0; i < blades; i++) {
    const round = rand() * TAU;
    const lean = 0.05 + Math.pow(rand(), 1.5) * 0.7;
    const length = 0.26 + rand() * 0.34;
    const out = new Vector3(Math.cos(round), 0, Math.sin(round));
    const wide = new Vector3(-Math.sin(round), 0, Math.cos(round)).multiplyScalar(0.006 + rand() * 0.005);
    const foot = out.clone().multiplyScalar(rand() * 0.07);
    const bend = foot.clone().addScaledVector(out, Math.sin(lean) * length * 0.6).addScaledVector(UP, Math.cos(lean) * length * 0.6);
    /* the tip falls over */
    const over = lean + 0.5 + rand() * 0.7;
    const tip = bend.clone().addScaledVector(out, Math.sin(over) * length * 0.4).addScaledVector(UP, Math.cos(over) * length * 0.4);
    const n = out.clone().multiplyScalar(0.45).addScaledVector(UP, 0.75).normalize();
    m.tri(foot.clone().sub(wide), foot.clone().add(wide), bend, n, 0.8, 0, 0, 0.6);
    m.tri(bend.clone().addScaledVector(wide, -0.6), bend.clone().addScaledVector(wide, 0.6), tip, n, 0.8, 0.6, 0.6, 1);
  }
  return m.build();
}

const PLANT_VERTEX = /* glsl */ `
attribute vec2 aLeaf;
attribute vec3 aInst;
uniform float uSink;
varying vec3 vPos;
varying vec3 vN;
varying vec2 vLeaf;
varying float vTint;
void main() {
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  wp.y -= uSink * smoothstep(4.7, 46.0, abs(aInst.x));
  vPos = wp.xyz;
  vN = mat3(modelMatrix) * mat3(instanceMatrix) * normal;
  vLeaf = aLeaf;
  vTint = aInst.y;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const PLANT_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vPos;
varying vec3 vN;
varying vec2 vLeaf;
varying float vTint;
${SKY_GLSL}
${LIGHT_GLSL}
void main() {
  vec3 n = normalize(vN);
  vec3 leaf = mix(vec3(0.024, 0.042, 0.018), vec3(0.060, 0.074, 0.030), vLeaf.y) * (0.7 + 0.6 * vTint);
  vec3 dry = vec3(0.070, 0.052, 0.030);
  vec3 bark = vec3(0.052, 0.042, 0.034) * (0.7 + 0.5 * vTint);
  vec3 straw = mix(vec3(0.026, 0.028, 0.013), vec3(0.070, 0.062, 0.030), vLeaf.y) * (0.6 + 0.8 * vTint);
  vec3 alb = vLeaf.x > 0.9 ? leaf : vLeaf.x > 0.6 ? straw : vLeaf.x > 0.2 ? dry : bark;
  /* at first light everything green is grey with dew */
  alb = mix(alb, vec3(dot(alb, vec3(0.3, 0.5, 0.2))) * vec3(0.8, 1.0, 0.95), uDay * 0.5);
  vec3 toSun = normalize(vec3(uDawnDir.x, 0.22, uDawnDir.z));
  vec3 light = uAmbient * (0.6 + 0.4 * n.y) + uSkyLight * (0.3 + 0.7 * max(dot(n, toSun), 0.0));
  vec3 col = alb * (light + lampLight(vPos, n, 0.6) + doorLight(vPos, n));
  col = atmos(col, vPos);
  gl_FragColor = vec4(col, 1.0);
}
`;

export interface Plants {
  readonly group: Group;
  dispose(): void;
}

interface Spot {
  lat: number;
  r: number;
  size: number;
}

export function createPlants(shared: Shared, quality: Quality): Plants {
  const group = new Group();
  group.name = "plants";
  const uniforms = landUniforms(shared);
  const material = new ShaderMaterial({ vertexShader: PLANT_VERTEX, fragmentShader: PLANT_FRAGMENT, uniforms, side: DoubleSide });
  const rand = mulberry(7700331);
  const half = ROAD.width / 2;
  const many = quality === "low" ? 0.55 : quality === "mid" ? 1 : 1.3;
  const disposables: { dispose(): void }[] = [material];

  const dry = (lat: number, r: number) => lakeReach(centreAt(r) + lat, r) > 1.06;
  /* the sky over the left of the roadside picture is kept clear: nothing tall across the road and ahead of the car */
  const clearSky = (lat: number, r: number) => lat > 0 && r > -3 && r < 130;
  /* and nothing tall on the verge between the hitchhiker and the road, where the page's words sit over the picture */
  const clearVerge = (lat: number, r: number) => lat < 0 && lat > -24 && r > -14 && r < 70;

  /* placed by hand, for the roadside picture: a pair behind the car's tail, one further off, flax along the far verge */
  const trees: Spot[] = [
    { lat: 15.6, r: -9.2, size: 1.12 },
    { lat: 18.4, r: -5.4, size: 0.86 },
    { lat: 47, r: -31, size: 1.0 },
    { lat: -19, r: -44, size: 1.05 },
  ];
  const ferns: Spot[] = [{ lat: 13.2, r: -19.5, size: 0.95 }];
  const flaxes: Spot[] = [
    { lat: 9.3, r: -15, size: 1.0 },
    { lat: 8.2, r: -22.5, size: 0.9 },
    { lat: 9.6, r: -25, size: 0.7 },
    { lat: 8.6, r: -36, size: 1.05 },
  ];

  const scatter = (list: Spot[], count: number, place: () => Spot | null) => {
    let made = 0;
    let tries = 0;
    while (made < count && tries++ < count * 30) {
      const s = place();
      if (!s) continue;
      list.push(s);
      made++;
    }
  };
  scatter(trees, Math.round(58 * many), () => {
    const r = PLACE.from + 260 + rand() * (PLACE.to - PLACE.from - 500);
    const lat = (rand() < 0.5 ? -1 : 1) * (half + 10 + 300 * rand() * rand());
    if (clearSky(lat, r) || clearVerge(lat, r) || !dry(lat, r) || cuttingAt(r) > 0.05) return null;
    return { lat, r, size: 0.75 + rand() * 0.55 };
  });
  /* tree ferns keep to the damp: the tops of the cutting's banks, and the lake's hills */
  scatter(ferns, Math.round(30 * many), () => {
    const r = PLACE.cutIn - 50 + rand() * (PLACE.cutOut - PLACE.cutIn + 90);
    const lat = (rand() < 0.5 ? -1 : 1) * (half + 3.6 + 26 * rand() * rand());
    if (cuttingAt(r) < 0.25) return null;
    return { lat, r, size: 0.7 + rand() * 0.6 };
  });
  scatter(ferns, Math.round(16 * many), () => {
    const r = PLACE.crest + rand() * (PLACE.to - PLACE.crest - 300);
    const lat = (rand() < 0.4 ? -1 : 1) * (half + 9 + 120 * rand());
    if (!dry(lat, r) || clearSky(lat, r)) return null;
    return { lat, r, size: 0.7 + rand() * 0.6 };
  });
  scatter(flaxes, Math.round(60 * many), () => {
    const r = PLACE.from + 300 + rand() * (PLACE.to - PLACE.from - 600);
    const lat = (rand() < 0.5 ? -1 : 1) * (half + 2.9 + 4.2 * rand());
    if (cuttingAt(r) > 0.05 || !dry(lat, r) || clearVerge(lat, r) || clearSky(lat, r)) return null;
    return { lat, r, size: 0.6 + rand() * 0.6 };
  });
  /* flax likes the water's edge */
  scatter(flaxes, Math.round(40 * many), () => {
    const round = rand() * TAU;
    const reach = 1.05 + rand() * 0.1;
    const x = LAKE.x + Math.cos(round) * LAKE.acrossRadius * reach;
    const r = LAKE.r + Math.sin(round) * LAKE.alongRadius * reach;
    const lat = x - centreAt(r);
    if (Math.abs(lat) < half + 2.5 || !dry(lat, r)) return null;
    return { lat, r, size: 0.7 + rand() * 0.7 };
  });

  const at = new Vector3();
  const q = new Quaternion();
  const m4 = new Matrix4();
  const lay = (name: string, build: (r: Rand) => BufferGeometry, spots: Spot[], kinds: number) => {
    for (let v = 0; v < kinds; v++) {
      const mine = spots.filter((_, i) => i % kinds === v);
      if (!mine.length) continue;
      const g = build(rand);
      const mesh = new InstancedMesh(g, material, mine.length);
      const inst = new Float32Array(mine.length * 3);
      mine.forEach((s, i) => {
        at.set(centreAt(s.r) + s.lat, groundAt(s.lat, s.r), -s.r);
        q.setFromAxisAngle(UP, rand() * TAU);
        m4.compose(at, q, new Vector3(s.size, s.size * (0.9 + rand() * 0.2), s.size));
        mesh.setMatrixAt(i, m4);
        inst.set([s.lat, rand(), 0], i * 3);
      });
      g.setAttribute("aInst", new InstancedBufferAttribute(inst, 3));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.frustumCulled = false;
      mesh.name = `${name}-${v}`;
      disposables.push(g);
      group.add(mesh);
    }
  };
  /* tussock along both verges, thickest where the car pulls over and thinning into the paddocks */
  const tufts: Spot[] = [];
  scatter(tufts, Math.round(5200 * many), () => {
    const r = -190 + rand() * (PLACE.stop + 260);
    const lat = (rand() < 0.5 ? -1 : 1) * (half + 1.15 + 16 * Math.pow(rand(), 2.2));
    if (cuttingAt(r) > 0.3 && Math.abs(lat) < half + 3) return null;
    if (!dry(lat, r)) return null;
    /* none on the apron where the car stands and its door's light falls */
    if (lat < 0 && lat > -(half + 5.2) && r > -9 && r < 8) return null;
    return { lat, r, size: 0.75 + rand() * 0.8 };
  });
  /* and along the lips of the cutting's banks, so their edge against the sky is ragged, not ruled */
  scatter(tufts, Math.round(900 * many), () => {
    const r = PLACE.cutIn - 40 + rand() * (PLACE.cutOut - PLACE.cutIn + 60);
    if (cuttingAt(r) < 0.15) return null;
    const lat = (rand() < 0.5 ? -1 : 1) * (half + 2.3 + 2.2 * rand());
    return { lat, r, size: 1.2 + rand() * 1.6 };
  });
  scatter(flaxes, Math.round(46 * many), () => {
    const r = PLACE.cutIn - 30 + rand() * (PLACE.cutOut - PLACE.cutIn + 40);
    if (cuttingAt(r) < 0.3) return null;
    return { lat: (rand() < 0.5 ? -1 : 1) * (half + 2.7 + 2.5 * rand()), r, size: 0.5 + rand() * 0.6 };
  });
  lay("tussock", tussock, tufts, 3);
  lay("cabbage-tree", cabbageTree, trees, 3);
  lay("tree-fern", treeFern, ferns, 2);
  lay("flax", flaxBush, flaxes, 2);

  return {
    group,
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
