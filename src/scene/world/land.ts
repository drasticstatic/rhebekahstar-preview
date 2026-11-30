/*
 * The land and the road.
 *
 * Back country: a two-lane chip-seal road, its verges and drains, paddocks
 * rolling up to foothills, and ranges on the horizon with a trace of snow.
 * All of it is built once from the route's sums (route.ts) and stays where it
 * is; the car is what moves through it.
 *
 * Nothing here is lit by a library light. Each surface works out its own
 * light from the same few numbers (glsl.ts): the sky overhead, the two lamps,
 * the open door, the air between.
 */
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  DataTexture,
  DoubleSide,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  RGBAFormat,
  RepeatWrapping,
  ShaderMaterial,
  UnsignedByteType,
  type Texture,
} from "three";
import { ROAD } from "../contract";
import { LIGHT_GLSL, SKY_GLSL, type Shared, type Uniforms } from "./glsl";
import { TAU, fbm2, mulberry, noise2, ridge2, smooth } from "./num";
import { PLACE, centreAt, groundAt, levelAt } from "./route";

/** A square of noise that repeats without a seam: four different grains, one in each channel. Made in code. */
export function makeNoiseTexture(): Texture {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  const rand = mulberry(8128);
  /* smooth noise that wraps: a coarse grid of random values, read back smoothly */
  const grid = (cells: number, salt: number) => {
    const g = new Float32Array(cells * cells);
    const rr = mulberry(salt);
    for (let i = 0; i < g.length; i++) g[i] = rr();
    return (u: number, v: number) => {
      const x = u * cells;
      const y = v * cells;
      const ix = Math.floor(x);
      const iy = Math.floor(y);
      const fx = x - ix;
      const fy = y - iy;
      const sx = fx * fx * (3 - 2 * fx);
      const sy = fy * fy * (3 - 2 * fy);
      const at = (i: number, j: number) => g[(((j % cells) + cells) % cells) * cells + (((i % cells) + cells) % cells)];
      return at(ix, iy) * (1 - sx) * (1 - sy) + at(ix + 1, iy) * sx * (1 - sy) + at(ix, iy + 1) * (1 - sx) * sy + at(ix + 1, iy + 1) * sx * sy;
    };
  };
  const g8 = grid(8, 3);
  const g16 = grid(16, 5);
  const g32 = grid(32, 7);
  const g64 = grid(64, 9);
  const g128 = grid(128, 13);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const i = (y * size + x) * 4;
      data[i] = Math.floor(rand() * 256);
      data[i + 1] = Math.floor((0.5 * g8(u, v) + 0.3 * g16(u, v) + 0.2 * g32(u, v)) * 255);
      data[i + 2] = Math.floor((0.45 * g32(u, v) + 0.35 * g64(u, v) + 0.2 * g128(u, v)) * 255);
      data[i + 3] = Math.floor((0.5 * g64(u, v) + 0.5 * g128(u, v)) * 255);
    }
  }
  const t = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType);
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  /* the road is seen at a glancing angle: without this its grain would smear */
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

const TERRAIN_VERTEX = /* glsl */ `
attribute float aLat;
uniform float uSink;
varying vec3 vPos;
varying vec3 vRoute;
varying vec3 vN;
varying float vLat;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  wp.y -= uSink * smoothstep(4.7, 46.0, abs(aLat));
  vPos = wp.xyz;
  vRoute = position;
  vN = mat3(modelMatrix) * normal;
  vLat = aLat;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const TERRAIN_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vPos;
varying vec3 vRoute;
varying vec3 vN;
varying float vLat;
${SKY_GLSL}
${LIGHT_GLSL}
void main() {
  vec3 n = normalize(vN);
  float a = abs(vLat);
  float patches = texture2D(uNoise, vRoute.xz * 0.0041).g;
  float clumps = texture2D(uNoise, vRoute.xz * 0.047).b;
  float blades = texture2D(uNoise, vRoute.xz * vec2(0.9, 0.31)).a;
  float grain = texture2D(uNoise, vRoute.xz * 0.37).r;
  float tufts = texture2D(uNoise, vRoute.xz * 0.23).b;
  /* paddock grass: dark green going to dry gold, rank and tufted on the verge */
  vec3 grass = mix(vec3(0.040, 0.052, 0.022), vec3(0.105, 0.094, 0.044), smoothstep(0.3, 0.75, patches));
  grass *= (0.6 + 0.8 * clumps) * (0.72 + 0.56 * blades);
  vec3 earth = vec3(0.060, 0.044, 0.030) * (0.55 + 0.9 * clumps) * (0.8 + 0.4 * grain);
  float steep = 1.0 - n.y;
  vec3 alb = mix(grass, earth, smoothstep(0.2, 0.52, steep + 0.12 * (clumps - 0.5)));
  /* gravel at the edge of the seal */
  vec3 gravel = vec3(0.075, 0.071, 0.064) * (0.5 + 1.0 * grain);
  alb = mix(gravel, alb, smoothstep(3.7, 5.1 + 0.6 * clumps, a));
  /* by day the grass is wet and pale with dew */
  alb = mix(alb, vec3(dot(alb, vec3(0.3, 0.5, 0.2))) * vec3(0.78, 1.0, 0.92) + vec3(0.006, 0.012, 0.014), uDay * 0.55);
  vec3 toSun = normalize(vec3(uDawnDir.x, 0.22, uDawnDir.z));
  vec3 light = uAmbient * (0.55 + 0.45 * n.y) + uSkyLight * (0.25 + 0.75 * max(dot(n, toSun), 0.0));
  light *= carShade(vPos);
  /* grass stands up, so the lamps catch it even where the ground lies flat to them */
  vec3 col = alb * (light + lampLight(vPos, n, 0.1) * (0.3 + 1.5 * blades * tufts) + doorLight(vPos, n) * uGroundDoor);
  col = atmos(col, vPos);
  gl_FragColor = vec4(col, 1.0);
}
`;

const ROAD_VERTEX = /* glsl */ `
attribute vec2 aRoad;
varying vec3 vPos;
varying vec2 vRoad;
varying vec3 vN;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vPos = wp.xyz;
  vRoad = aRoad;
  vN = mat3(modelMatrix) * normal;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const ROAD_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vPos;
varying vec2 vRoad;
varying vec3 vN;
uniform float uWet;
${SKY_GLSL}
${LIGHT_GLSL}
void main() {
  float lat = vRoad.x;
  float r = vRoad.y;
  float a = abs(lat);
  vec2 uv = vec2(lat, r);
  float chip = texture2D(uNoise, uv * 0.43).r;
  float chip2 = texture2D(uNoise, uv * 1.37 + 0.31).r;
  float streak = texture2D(uNoise, uv * vec2(0.06, 0.011)).g;
  float patchy = texture2D(uNoise, uv * 0.019 + 0.5).b;
  float worn = texture2D(uNoise, uv * 0.21).b;
  float dist = length(vPos - cameraPosition);
  float near = 1.0 - smoothstep(18.0, 70.0, dist);

  /* chip seal: dark blue-grey stone, each chip a little different; polished and darker where the wheels run */
  vec3 seal = vec3(0.030, 0.032, 0.037) * (0.9 + 0.22 * (streak - 0.5) + 0.3 * (patchy - 0.5));
  seal *= 1.0 + near * (1.1 * (chip - 0.5) + 0.6 * (chip2 - 0.5));
  /* by day the seal is a plain blue-grey */
  seal = mix(seal, vec3(0.034, 0.038, 0.044), uDay * 0.6);
  float lane = abs(a - ${(ROAD.laneWidth / 2).toFixed(2)});
  float wheel = exp(-pow((lane - 0.82) / 0.3, 2.0));
  seal *= 1.0 - 0.2 * wheel;
  float sheen = clamp(0.32 + 0.26 * wheel * (0.5 + streak) + 0.5 * (patchy - 0.4) + 0.3 * (worn - 0.5), 0.05, 1.0);

  /* paint: a dashed white line down the middle (three metres on, seven off) and a solid line near each edge, worn by tyres */
  float w = max(fwidth(a), 1e-4);
  float edgeLine = 1.0 - smoothstep(0.05 - w, 0.05 + w, abs(a - 3.27));
  edgeLine *= clamp(0.1 / (w * 2.0), 0.0, 1.0);
  float wr = max(fwidth(r), 1e-4);
  float along = fract(r / 10.0) * 10.0;
  float dash = smoothstep(0.0, wr, along) * (1.0 - smoothstep(3.0 - wr, 3.0 + wr, along));
  float centreLine = (1.0 - smoothstep(0.055 - w, 0.055 + w, a)) * dash * clamp(0.11 / (w * 2.0), 0.0, 1.0);
  /* worn: thin in places, and gone where the tyres have had it longest */
  float wear = smoothstep(0.2, 0.55, worn * 0.75 + chip * 0.35 * near + 0.25 * (1.0 - near));
  float paint = max(edgeLine, centreLine) * (0.3 + 0.7 * wear) * (0.75 + 0.25 * streak);
  vec3 alb = mix(seal, vec3(0.2, 0.2, 0.185) * (0.8 + 0.4 * chip2 * near + 0.2 * (1.0 - near)), paint);

  /* loose gravel beyond the edge of the seal */
  float off = smoothstep(3.47, 3.56 + 0.08 * chip, a);
  alb = mix(alb, vec3(0.075, 0.071, 0.064) * (0.5 + 1.0 * chip2), off);
  sheen *= 1.0 - off;

  vec3 n = normalize(vN);
  float shade = carShade(vPos);
  vec3 col = alb * (uAmbient * 0.7 * shade + uSkyLight * 0.7 * shade + lampLight(vPos, n, 0.07) + doorLight(vPos, n) * uGroundDoor);
  /* the paint has glass in it and throws the lamps straight back */
  /* (a little: a painted dash near the car must stay paint, not a white lozenge) */
  col += paint * vec3(0.9, 0.9, 0.84) * min(uLampCol * lampBack(vPos) * 0.02, vec3(0.5));

  /* faintly wet: it mirrors the low sky at a glancing angle, and catches the lamps of a car coming toward the eye */
  vec3 v = normalize(cameraPosition - vPos);
  vec3 rough = normalize(n + vec3(chip - 0.5, 0.0, chip2 - 0.5) * 0.05 * near);
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(rough, v), 0.0), 5.0);
  vec3 rd = reflect(-v, rough);
  rd.y = max(rd.y, 0.012);
  /* by day the wet seal shows the sky's light but little of its colour: a pale grey-blue shine, not a rose one */
  vec3 mirrored = skyBase(normalize(rd));
  mirrored = mix(mirrored, vec3(dot(mirrored, vec3(0.3, 0.5, 0.2))) * vec3(0.9, 0.97, 1.06), uDay * 0.8);
  col += mirrored * fres * sheen * uWet * shade * (1.0 - 0.5 * uDay);
  float glint = 0.0;
  for (int i = 0; i < 2; i++) {
    vec3 toLamp = uLampPos[i] - vPos;
    float d2 = dot(toLamp, toLamp);
    vec3 l = toLamp * inversesqrt(max(d2, 1e-4));
    vec3 h = normalize(l + v);
    glint += pow(max(dot(rough, h), 0.0), 420.0) * lampBeam(-l) / (1.0 + d2 * 0.0006);
  }
  col += uLampCol * glint * sheen * uWet * 0.9;
  col = atmos(col, vPos);
  gl_FragColor = vec4(col, 1.0);
}
`;

const RANGE_VERTEX = /* glsl */ `
attribute vec3 aRange;
uniform float uSink;
varying vec3 vPos;
varying vec3 vRange;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  wp.y -= uSink * 4.5;
  vPos = wp.xyz;
  vRange = aRange;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const RANGE_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vPos;
varying vec3 vRange;
${SKY_GLSL}
${LIGHT_GLSL}
void main() {
  float height = vRange.x;
  float az = vRange.y;
  float far = vRange.z;
  vec3 dir = normalize(vPos - cameraPosition);
  vec3 haze = mix(skyBase(normalize(vec3(dir.x, 0.02, dir.z))), uDayHaze, uDay * 0.94);
  /* gullies and spurs, from noise that runs down the face */
  float face = texture2D(uNoise, vec2(az * 9.0, height * 0.0022 + az)).g;
  float rib = texture2D(uNoise, vec2(az * 31.0, height * 0.0011)).b;
  vec3 rock = vec3(0.045, 0.045, 0.05) * (0.6 + 0.8 * face);
  /* snow above a ragged line: the tops only, and more of it on the far range */
  float line = mix(900.0, 455.0, far) + 150.0 * (face - 0.5) + 90.0 * (rib - 0.5);
  float snow = smoothstep(line, line + 110.0, height) * (0.55 + 0.45 * rib);
  vec3 alb = mix(rock, vec3(0.74, 0.77, 0.82), snow);
  vec3 toSun = normalize(vec3(uDawnDir.x, 0.25, uDawnDir.z));
  float lit = 0.55 + 0.45 * (rib - 0.5) * 2.0 * 0.4 + 0.3 * max(dot(-dir, toSun), 0.0);
  vec3 col = alb * (uAmbient * 1.5 + uSkyLight * lit);
  float veil = mix(0.38, 0.62, far) + 0.2 * uDay;
  col = mix(col, haze, veil);
  /* by day the ranges stand in a low mist */
  col = mix(col, mix(haze, uMistCol, 0.5), uMist.x * 900.0 * exp(-max(height, 0.0) / 140.0));
  gl_FragColor = vec4(col, 1.0);
}
`;

const SKIRT_VERTEX = /* glsl */ `
varying vec3 vPos;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const SKIRT_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vPos;
${SKY_GLSL}
${LIGHT_GLSL}
void main() {
  vec3 col = vec3(0.05, 0.055, 0.04) * (uAmbient + uSkyLight * 0.5);
  col = atmos(col, vPos);
  gl_FragColor = vec4(col, 1.0);
}
`;

export function landUniforms(shared: Shared): Uniforms {
  return {
    uTime: shared.uTime,
    uDay: shared.uDay,
    uDawn: shared.uDawn,
    uZen: shared.uZen,
    uHor: shared.uHor,
    uAir: shared.uAir,
    uDawnCol: shared.uDawnCol,
    uDawnWarm: shared.uDawnWarm,
    uDawnDir: shared.uDawnDir,
    uDayZen: shared.uDayZen,
    uDayMid: shared.uDayMid,
    uDayHor: shared.uDayHor,
    uDayPearl: shared.uDayPearl,
    uDayHaze: shared.uDayHaze,
    uFog: shared.uFog,
    uMist: shared.uMist,
    uMistCol: shared.uMistCol,
    uAmbient: shared.uAmbient,
    uSkyLight: shared.uSkyLight,
    uLand: shared.uLand,
    uLampPos: shared.uLampPos,
    uLampFwd: shared.uLampFwd,
    uLampRight: shared.uLampRight,
    uLampUp: shared.uLampUp,
    uLampCol: shared.uLampCol,
    uLampShape: shared.uLampShape,
    uCarInv: shared.uCarInv,
    uCarSolid: shared.uCarSolid,
    uCarBox: shared.uCarBox,
    uCabinCol: shared.uCabinCol,
    uDoorOpen: shared.uDoorOpen,
    uDoorSrc: shared.uDoorSrc,
    uDoorBox: shared.uDoorBox,
    uDoorX: shared.uDoorX,
    uDoorLen: shared.uDoorLen,
    uGroundDoor: shared.uGroundDoor,
    uGroundShade: shared.uGroundShade,
    uNoise: shared.uNoise,
    uSink: shared.uSink,
    uWet: shared.uWet,
    uPx: shared.uPx,
  };
}

/** The two far ranges: how far off, how high, and which is under snow. */
export const RANGES = [
  { radius: 3300, far: 0, scale: 330, floor: 30, salt: 3 },
  { radius: 5400, far: 1, scale: 690, floor: 120, salt: 9 },
] as const;

/** The height of a range's skyline at a point round the horizon (t from 0 to 1, once round). */
export function rangeHeight(layer: (typeof RANGES)[number], t: number): number {
  const az = t * TAU;
  const cx = Math.cos(az);
  const sz = Math.sin(az);
  /* a ridge line that comes round to meet itself: noise read on a circle */
  const bend = (fbm2(cx * 1.3 + layer.salt, sz * 1.3 + 2.2, 3, 5) - 0.5) * 1.5;
  const u = cx * 1.7 + 7.1 + layer.salt + bend;
  const v = sz * 1.7 + 3.3 - bend;
  /* broad massifs, with ridges and spurs worked into them: no lone cones */
  const mass = smooth(0.3, 0.74, fbm2(u, v, 4, layer.salt * 7));
  const spurs = ridge2(u * 3.4 + 1.2, v * 3.4, 5, layer.salt * 3);
  const jag = (fbm2(u * 13, v * 13, 4, layer.salt + 1) - 0.5) * 0.11 + (noise2(u * 58, v * 58, layer.salt + 2) - 0.5) * 0.028;
  return layer.floor + layer.scale * Math.max(0, mass * (0.42 + 0.58 * spurs) + jag * (0.25 + 0.75 * mass));
}

/** Distances to the side of the road at which the ground is measured: close together by the road, wide apart far off. */
function lateralStops(): number[] {
  const half = ROAD.width / 2;
  const side = [0, 1.75, half, half + 0.55, half + 1.1, half + 1.7, half + 2.3, half + 2.9, half + 3.6, half + 4.6, half + 5.8, 10.5, 12.5];
  let v = 12.5;
  while (v < 1500) {
    v *= 1.155;
    side.push(Math.min(v, 1500));
  }
  const all: number[] = [];
  for (let i = side.length - 1; i > 0; i--) all.push(-side[i]);
  for (const s of side) all.push(s);
  return all;
}

export interface Land {
  readonly group: Group;
  /** Things that go with the eye, not the ground: the far ranges and the plain beyond the built land. */
  readonly far: Group;
  dispose(): void;
}

export function createLand(shared: Shared): Land {
  const group = new Group();
  group.name = "land";
  const far = new Group();
  far.name = "far";
  const uniforms = landUniforms(shared);
  const disposables: { dispose(): void }[] = [];

  /* the ground, in lengths along the road so that what is behind the eye is not drawn */
  const stops = lateralStops();
  const step = 5;
  const rows = Math.round((PLACE.to - PLACE.from) / step) + 1;
  const cols = stops.length;
  const heights = new Float32Array(rows * cols);
  for (let j = 0; j < rows; j++) {
    const r = PLACE.from + j * step;
    for (let i = 0; i < cols; i++) heights[j * cols + i] = groundAt(stops[i], r);
  }
  const terrainMaterial = new ShaderMaterial({ vertexShader: TERRAIN_VERTEX, fragmentShader: TERRAIN_FRAGMENT, uniforms });
  disposables.push(terrainMaterial);
  const rowsPerPiece = 80;
  for (let start = 0; start < rows - 1; start += rowsPerPiece) {
    const end = Math.min(rows - 1, start + rowsPerPiece);
    const count = end - start + 1;
    const position = new Float32Array(count * cols * 3);
    const lat = new Float32Array(count * cols);
    for (let j = 0; j < count; j++) {
      const r = PLACE.from + (start + j) * step;
      const cx = centreAt(r);
      for (let i = 0; i < cols; i++) {
        const k = j * cols + i;
        position[k * 3] = cx + stops[i];
        /* the ground lies a hand below the seal where the road is, so the two never fight */
        position[k * 3 + 1] = heights[(start + j) * cols + i] - (Math.abs(stops[i]) <= ROAD.width / 2 + 0.6 ? 0.07 : 0);
        position[k * 3 + 2] = -r;
        lat[k] = stops[i];
      }
    }
    const index: number[] = [];
    for (let j = 0; j < count - 1; j++) {
      for (let i = 0; i < cols - 1; i++) {
        const a = j * cols + i;
        const b = a + 1;
        const c = a + cols;
        const d = c + 1;
        index.push(a, b, c, b, d, c);
      }
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(position, 3));
    g.setAttribute("aLat", new BufferAttribute(lat, 1));
    g.setIndex(index);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    disposables.push(g);
    const mesh = new Mesh(g, terrainMaterial);
    mesh.name = "ground";
    group.add(mesh);
  }

  /* the road: its own strip, laid a hair above the ground */
  {
    const across = [-4.7, -3.5, -1.75, 0, 1.75, 3.5, 4.7];
    const rStep = 4;
    const n = Math.round((PLACE.to - PLACE.from) / rStep) + 1;
    const position = new Float32Array(n * across.length * 3);
    const road = new Float32Array(n * across.length * 2);
    for (let j = 0; j < n; j++) {
      const r = PLACE.from + j * rStep;
      const cx = centreAt(r);
      const y = levelAt(r);
      for (let i = 0; i < across.length; i++) {
        const k = j * across.length + i;
        const a = Math.abs(across[i]);
        position[k * 3] = cx + across[i];
        position[k * 3 + 1] = y - 0.012 * Math.min(a, 3.5) - (a > 3.5 ? 0.09 : 0);
        position[k * 3 + 2] = -r;
        road[k * 2] = across[i];
        road[k * 2 + 1] = r;
      }
    }
    const index: number[] = [];
    for (let j = 0; j < n - 1; j++) {
      for (let i = 0; i < across.length - 1; i++) {
        const a = j * across.length + i;
        const b = a + 1;
        const c = a + across.length;
        const d = c + 1;
        index.push(a, b, c, b, d, c);
      }
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(position, 3));
    g.setAttribute("aRoad", new BufferAttribute(road, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    const m = new ShaderMaterial({ vertexShader: ROAD_VERTEX, fragmentShader: ROAD_FRAGMENT, uniforms });
    const mesh = new Mesh(g, m);
    mesh.name = "road";
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    disposables.push(g, m);
    group.add(mesh);
  }

  /* the ranges: two walls of mountain far off, the further one higher and under snow */
  {
    const steps = 1440;
    const position: number[] = [];
    const range: number[] = [];
    const index: number[] = [];
    for (const layer of RANGES) {
      const base = position.length / 3;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const az = t * TAU;
        const cx = Math.cos(az);
        const sz = Math.sin(az);
        const h = rangeHeight(layer, t);
        position.push(cx * layer.radius, -420, sz * layer.radius, cx * layer.radius, h, sz * layer.radius);
        range.push(-420, t, layer.far, h, t, layer.far);
        if (i < steps) {
          const a = base + i * 2;
          index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
    g.setAttribute("aRange", new BufferAttribute(new Float32Array(range), 3));
    g.setIndex(index);
    const m = new ShaderMaterial({ vertexShader: RANGE_VERTEX, fragmentShader: RANGE_FRAGMENT, uniforms, side: DoubleSide });
    const mesh = new Mesh(g, m);
    mesh.name = "ranges";
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    disposables.push(g, m);
    far.add(mesh);
  }

  /* the plain that runs on beyond the built land, to the foot of the ranges */
  {
    const g = new CircleGeometry(5600, 48);
    g.rotateX(-Math.PI / 2);
    const m = new ShaderMaterial({ vertexShader: SKIRT_VERTEX, fragmentShader: SKIRT_FRAGMENT, uniforms });
    const mesh = new Mesh(g, m);
    mesh.name = "plain";
    mesh.position.y = -46;
    mesh.frustumCulled = false;
    mesh.renderOrder = 6;
    disposables.push(g, m);
    far.add(mesh);
  }

  return {
    group,
    far,
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}

/** A soft round spot, drawn in code: used wherever a point of light needs a face. */
export function makeSpotTexture(): Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  if (g) {
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.25, "rgba(255,255,255,0.55)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
  }
  return new CanvasTexture(c);
}
