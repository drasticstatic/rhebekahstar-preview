/*
 * The sky: a dome that goes wherever the eye goes.
 *
 * Far to near: the night's own colour and airglow (or the morning), the Milky
 * Way from its painted texture, the faintest stars scattered where the band
 * is thick, then the stars as points of light, each with its true brightness
 * and colour. Sirius flickers through the spectrum when it is low. A figure's
 * lines are drawn one by one when it is in focus.
 *
 * Night vision is one number, `adapt`: it sets how faint a star may be and
 * still be seen, and how much of the band has come out of the dark.
 *
 * The same sky is drawn into a cube, small, for the car to reflect.
 */
import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  DoubleSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  CubeCamera,
  DynamicDrawUsage,
  EqualStencilFunc,
  Group,
  HalfFloatType,
  KeepStencilOp,
  LineSegments,
  LinearFilter,
  Matrix3,
  Matrix4,
  Mesh,
  NoBlending,
  Points,
  Quaternion,
  Scene,
  ShaderMaterial,
  UnsignedByteType,
  Vector2,
  Vector3,
  WebGLCubeRenderTarget,
  type CubeTexture,
  type Texture,
  type WebGLRenderer,
} from "three";
import type { Quality, SkyMapInput } from "../contract";
import { bakeBand } from "./band";
import { NOISE_GLSL, SKY_GLSL, type Shared, type Uniforms } from "./glsl";
import { RAD, clamp01 } from "./num";
import { SOUTH_POLE, buildStarMap, type StarMap } from "./starmap";

const MAX_FIGURES = 12;
const MAX_GLOWS = 24;

/** The sky's light without its point stars: shared by the dome and by the water that mirrors it. */
export const SKY_LIT_GLSL = /* glsl */ `
uniform sampler2D uBand;
uniform float uAdapt;
uniform float uRich;
uniform float uBreath;
uniform float uRainbow;
uniform float uBandGain;
uniform float uDust;
uniform float uSkyTime;

vec3 spectrumUp(float t) {
  /* green at the foot, then gold, rose and violet at the top */
  const vec3 c0 = vec3(0.122, 0.768, 0.371);
  const vec3 c1 = vec3(0.922, 0.863, 0.195);
  const vec3 c2 = vec3(1.0, 0.456, 0.089);
  const vec3 c3 = vec3(1.0, 0.147, 0.242);
  const vec3 c4 = vec3(0.451, 0.283, 1.0);
  t = clamp(t, 0.0, 1.0) * 4.0;
  vec3 c = mix(c0, c1, clamp(t, 0.0, 1.0));
  c = mix(c, c2, clamp(t - 1.0, 0.0, 1.0));
  c = mix(c, c3, clamp(t - 2.0, 0.0, 1.0));
  c = mix(c, c4, clamp(t - 3.0, 0.0, 1.0));
  return c;
}
/* ribbons of light low in the sky, when the spectrum is let loose */
vec3 ribbons(vec3 w) {
  float up = w.y;
  if (up < 0.004) return vec3(0.0);
  float az = atan(w.x, -w.z);
  float t = uSkyTime * 0.05;
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float u = az * (1.0 + fi) + fi * 2.1;
    float foot = 0.05 + 0.055 * fi + 0.04 * sin(u * 1.3 + t * 2.0 + fi) + 0.025 * sin(u * 3.1 - t * 1.4);
    float tall = 0.06 + 0.1 * vnoise(vec2(u * 1.4 + 3.0, fi * 5.0 + t));
    float hgt = up - foot;
    float body = smoothstep(-0.014, 0.012, hgt) * exp(-max(hgt, 0.0) / tall);
    float rays = 0.4 + 0.6 * vnoise(vec2(az * 34.0 + fi * 9.0 + sin(up * 5.0 + fi) * 0.8, t * 2.0 + fi));
    rays *= 0.65 + 0.35 * vnoise(vec2(az * 96.0 - fi * 4.0, t * 3.0 - fi));
    float fold = smoothstep(0.3, 0.72, vnoise(vec2(u * 1.1 + t, fi * 3.0)));
    float k = clamp(hgt / (tall * 1.9), 0.0, 1.0);
    vec3 c = spectrumUp(k + 0.1 * sin(u * 0.7 + fi * 2.0));
    if (i == 1) c = mix(c, vec3(0.107, 0.578, 1.0), 0.45 * (1.0 - k));
    sum += c * body * rays * fold * (1.0 - 0.2 * fi);
  }
  return sum;
}
/* the faintest stars: one to a cell of a grid laid on a cube round the eye */
vec3 starDust(vec3 s, float cells, float density, float seed) {
  vec3 a = abs(s);
  float m = max(a.x, max(a.y, a.z));
  vec2 uv;
  float face;
  if (m == a.x) { uv = s.yz / a.x; face = s.x > 0.0 ? 0.0 : 1.0; }
  else if (m == a.y) { uv = s.zx / a.y; face = s.y > 0.0 ? 2.0 : 3.0; }
  else { uv = s.xy / a.z; face = s.z > 0.0 ? 4.0 : 5.0; }
  vec2 g = (uv * 0.5 + 0.5) * cells;
  vec2 fw = fwidth(g);
  if (max(fw.x, fw.y) > 0.42) return vec3(0.0);
  vec2 cell = floor(g);
  vec3 h = hash33(vec3(cell, face * 13.0 + seed));
  if (h.z > density) return vec3(0.0);
  vec2 centre = cell + 0.16 + 0.68 * h.xy;
  vec2 px = (g - centre) / max(fw, vec2(1e-5));
  float r2 = dot(px, px);
  float bright = h.z / max(density, 1e-4);
  bright = 0.1 + 0.9 * bright * bright * bright * bright;
  vec3 c = mix(vec3(1.0, 0.84, 0.66), vec3(0.76, 0.85, 1.0), smoothstep(0.2, 0.8, h.x));
  return c * (bright * exp(-r2 / 0.95));
}
/* w: the way looked, in the world. s: the same way, on the dome. dust: 1 to scatter the faintest stars. */
vec3 skyLit(vec3 w, vec3 s, float dust) {
  vec3 col = skyBase(w);
  float up = max(w.y, 0.0);
  float am = airmass(up);
  float ext = exp(-0.19 * (am - 1.0));
  float night = 1.0 - uDay;
  if (night > 0.004) {
    float lon = atan(-s.z, s.x);
    float lat = asin(clamp(s.y, -1.0, 1.0));
    vec4 band = texture2D(uBand, vec2(lon / 6.2831853 + 0.5, lat / 3.1415927 + 0.5));
    float lum = dot(band.rgb, vec3(0.30, 0.52, 0.18));
    float a = uAdapt;
    /* the faint parts wait for the eye; the colour comes last */
    float wait = mix(0.5, 0.0, smoothstep(0.0, 0.8, a));
    float seen = mix(smoothstep(wait, wait + 0.32, lum), 1.0, smoothstep(0.7, 1.0, a)) * mix(0.05, 1.0, a * a * (3.0 - 2.0 * a));
    float chroma = smoothstep(0.3, 1.0, a);
    vec3 grey = vec3(lum) * vec3(0.80, 0.89, 1.0);
    vec3 full = vec3(lum) + (band.rgb - vec3(lum)) * (0.8 + 0.75 * uRich);
    vec3 bandCol = mix(grey, max(full, 0.0), chroma);
    /* dawn takes the band from the bottom up */
    float wash = 1.0 - uDawn * 0.75 * exp(-up / 0.3);
    col += bandCol * seen * ext * uBandGain * (1.0 + 0.05 * uBreath) * night * wash;
    if (dust > 0.5) {
      float dens = (0.05 + 0.5 * band.a) * smoothstep(0.22, 1.0, a);
      vec3 d = starDust(s, 230.0, dens, 1.0) + starDust(s, 470.0, dens * 0.85, 7.0) * 0.55;
      /* where the band is bright its stars are bright too: it is made of them */
      col += d * uDust * (1.0 + 9.0 * lum * seen) * ext * night * wash * smoothstep(0.0, 0.05, w.y);
    }
  }
  if (uRainbow > 0.003) col += ribbons(w) * uRainbow * (0.085 + 0.04 * uBreath) * (1.0 - 0.8 * uDay);
  return col;
}
`;

const DOME_VERTEX = /* glsl */ `
varying vec3 vSky;
varying vec3 vWorld;
void main() {
  vSky = position;
  vWorld = mat3(modelMatrix) * position;
  vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * vWorld, 1.0);
  gl_Position = clip.xyww;
}
`;

const DOME_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vSky;
varying vec3 vWorld;
uniform float uEnv;
uniform vec3 uGround;
${NOISE_GLSL}
${SKY_GLSL}
${SKY_LIT_GLSL}
void main() {
  vec3 w = normalize(vWorld);
  vec3 col = skyLit(w, normalize(vSky), 1.0 - uEnv);
  /* in the cube the car reflects, the lower half is the dark ground */
  if (uEnv > 0.5) col = mix(col, uGround, smoothstep(0.01, -0.05, w.y));
  gl_FragColor = vec4(col, 1.0);
}
`;

const STAR_VERTEX = /* glsl */ `
attribute vec4 aStar;
attribute vec3 aCol;
uniform float uLimit;
uniform float uPx;
uniform float uStarTime;
uniform float uTwinkle;
uniform float uGain;
uniform float uMirror;
uniform float uRainbow;
uniform float uSoft;
uniform sampler2D uSkyline;
uniform float uSkylineOn;
uniform float uYaw;
varying vec3 vCol;
varying vec4 vShape;
varying float vSize;
float airmass(float up) {
  return 1.0 / (up + 0.025 * exp(-11.0 * up));
}
void main() {
  vec3 w = normalize(mat3(modelMatrix) * position);
  float up = w.y;
  w.y *= uMirror;
  vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * w, 1.0);
  float mag = aStar.x;
  float seen = 1.0 - smoothstep(uLimit - 1.1, uLimit + 0.3, mag);
  float am = airmass(max(up, 0.0));
  float thick = clamp((am - 1.0) / 7.0, 0.0, 1.0);
  float ext = exp(-0.21 * (am - 1.0)) * smoothstep(-0.004, 0.022, up);
  float flux = pow(2.512, -mag) * seen * ext * uGain;
  if (uSkylineOn > 0.5) {
    /* mirrored in water: a star behind the mirrored hills is not there */
    float top = texture2D(uSkyline, vec2((atan(w.x, -w.z) + uYaw) / 6.2831853 + 0.5, 0.5)).r;
    flux *= smoothstep(top, top + 0.012, asin(clamp(up, -1.0, 1.0)));
  }
  float ph = aStar.y * 6.2831853;
  float fl = sin(uStarTime * (5.1 + aStar.y * 4.3) + ph * 7.0) * sin(uStarTime * (3.3 + aStar.y * 2.9) + ph * 3.0);
  flux *= 1.0 + uTwinkle * (0.06 + 0.3 * thick) * fl;
  vec3 c = aCol * mix(vec3(1.0), vec3(1.0, 0.8, 0.56), thick);
  if (aStar.w > 0.5) {
    /* the brightest star of all, low in thick air, flashes through the colours */
    float lowness = smoothstep(0.85, 0.22, up);
    float t = uStarTime * 2.9 + sin(uStarTime * 2.3) * 0.8 + sin(uStarTime * 0.71) * 2.0;
    vec3 flash = 0.5 + 0.5 * cos(6.2831853 * (t + vec3(0.0, 0.33, 0.67)));
    float amount = uTwinkle * lowness * (0.3 + 0.3 * uRainbow) * (0.55 + 0.45 * sin(uStarTime * 9.1 + 1.3) * sin(uStarTime * 5.7));
    c = mix(c, c * (0.3 + 1.7 * flash), clamp(amount, 0.0, 0.75));
  }
  float peak = flux * 17.0;
  float cap = 7.0;
  float sig = (0.62 + uSoft) * sqrt(max(1.0, peak / cap));
  peak = min(peak, cap) / (1.0 + uSoft * 1.6);
  float halo = min(flux * 0.5, 1.5);
  float spike = aStar.z * min(flux * 0.42, 1.5);
  float size = max(3.2, sig * 6.5);
  size = max(size, step(0.03, halo) * (9.0 + 16.0 * sqrt(halo)));
  size = max(size, step(0.01, spike) * (22.0 + 26.0 * spike));
  if (flux < 0.0006) clip = vec4(2.0, 2.0, 2.0, 1.0);
  else clip.z = clip.w;
  gl_Position = clip;
  gl_PointSize = size * uPx;
  vCol = c;
  vShape = vec4(peak, sig, halo, spike);
  vSize = size;
}
`;

const STAR_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vCol;
varying vec4 vShape;
varying float vSize;
void main() {
  vec2 q = (gl_PointCoord - 0.5) * vSize;
  float r2 = dot(q, q);
  float r = sqrt(r2);
  float edge = 1.0 - smoothstep(vSize * 0.32, vSize * 0.5, r);
  float light = vShape.x * exp(-r2 / (2.0 * vShape.y * vShape.y));
  light += vShape.z * 0.11 / (1.0 + r2 * 0.4);
  if (vShape.w > 0.0) {
    /* fine spikes, a little off the square, each pair a different length */
    vec2 s = mat2(0.9703, 0.2419, -0.2419, 0.9703) * q;
    float a = exp(-abs(s.y) * 3.0) / (1.0 + abs(s.x) * 0.3);
    float b = exp(-abs(s.x) * 3.0) / (1.0 + abs(s.y) * 0.42);
    light += (a + b * 0.75) * vShape.w * 0.34;
  }
  light *= edge;
  if (light < 0.0004) discard;
  gl_FragColor = vec4(vCol * light, 1.0);
}
`;

const LINE_VERTEX = /* glsl */ `
attribute vec3 aA;
attribute vec3 aB;
attribute vec4 aInfo;
uniform vec2 uRes;
uniform float uWidth;
uniform float uDraw[${MAX_FIGURES}];
uniform float uShow[${MAX_FIGURES}];
varying float vSide;
varying float vSeq;
varying float vDraw;
varying float vShow;
void main() {
  vec3 a = normalize(mat3(modelMatrix) * aA);
  vec3 b = normalize(mat3(modelMatrix) * aB);
  vec4 ca = projectionMatrix * vec4(mat3(viewMatrix) * a, 1.0);
  vec4 cb = projectionMatrix * vec4(mat3(viewMatrix) * b, 1.0);
  int fig = int(aInfo.w + 0.5);
  vDraw = uDraw[fig];
  vShow = uShow[fig];
  vSide = aInfo.x;
  vSeq = aInfo.z;
  if (ca.w < 0.02 || cb.w < 0.02 || vShow < 0.003 || min(a.y, b.y) < -0.02) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  vec2 na = ca.xy / ca.w;
  vec2 nb = cb.xy / cb.w;
  vec2 dir = normalize((nb - na) * uRes);
  vec2 perp = vec2(-dir.y, dir.x);
  vec2 at = mix(na, nb, aInfo.y) + perp * aInfo.x * uWidth * 2.0 / uRes;
  gl_Position = vec4(at, 1.0, 1.0);
}
`;

const LINE_FRAGMENT = /* glsl */ `
precision highp float;
uniform vec3 uLineCol;
varying float vSide;
varying float vSeq;
varying float vDraw;
varying float vShow;
void main() {
  float across = 1.0 - smoothstep(0.15, 1.0, abs(vSide));
  float drawn = 1.0 - smoothstep(vDraw - 0.004, vDraw + 0.004, vSeq);
  /* the tip of the line being drawn is a little brighter */
  float tip = exp(-max(vDraw - vSeq, 0.0) * 60.0) * step(vDraw, 0.999);
  float a = across * drawn * vShow;
  if (a < 0.003) discard;
  gl_FragColor = vec4(uLineCol * a * (1.0 + 1.6 * tip), 1.0);
}
`;

const GLOW_VERTEX = /* glsl */ `
attribute vec4 aGlow;
attribute vec3 aCol;
uniform float uPx;
uniform float uStarTime;
uniform float uTwinkle;
varying vec3 vCol;
varying float vStrength;
void main() {
  vec3 w = normalize(mat3(modelMatrix) * position);
  vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * w, 1.0);
  float pulse = 1.0 + uTwinkle * 0.2 * sin(uStarTime * 5.2 + aGlow.y * 6.2831853);
  vStrength = aGlow.x * pulse * smoothstep(-0.01, 0.03, w.y);
  if (vStrength < 0.004) clip = vec4(2.0, 2.0, 2.0, 1.0);
  else clip.z = clip.w;
  gl_Position = clip;
  gl_PointSize = (22.0 + 22.0 * aGlow.x * pulse) * uPx;
  vCol = aCol;
}
`;

const GLOW_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vCol;
varying float vStrength;
void main() {
  vec2 q = (gl_PointCoord - 0.5) * 2.0;
  float r = length(q);
  float soft = exp(-r * r * 7.0) * 0.5 + exp(-r * r * 70.0) * 2.2;
  /* a thin ring, like a note held */
  float ring = exp(-pow((r - 0.6) / 0.03, 2.0)) * 0.3;
  float light = (soft + ring) * (1.0 - smoothstep(0.82, 1.0, r)) * vStrength;
  if (light < 0.002) discard;
  gl_FragColor = vec4(vCol * light, 1.0);
}
`;

const TRAIL_VERTEX = /* glsl */ `
attribute vec4 aStar;
attribute vec3 aCol;
attribute float aStep;
uniform float uLimit;
uniform float uGain;
uniform float uTrail;
uniform vec3 uPole;
varying vec3 vCol;
vec3 turn(vec3 v, vec3 k, float a) {
  float c = cos(a);
  float s = sin(a);
  return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c);
}
void main() {
  vec3 w = normalize(mat3(modelMatrix) * turn(position, uPole, -uTrail * aStep));
  vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * w, 1.0);
  float seen = 1.0 - smoothstep(uLimit - 1.6, uLimit - 0.4, aStar.x);
  float flux = pow(2.512, -aStar.x) * seen * uGain * smoothstep(-0.004, 0.03, w.y);
  /* older light is fainter */
  vCol = aCol * min(flux * 3.0, 1.2) * (1.0 - 0.75 * aStep);
  if (flux < 0.002) clip = vec4(2.0, 2.0, 2.0, 1.0);
  else clip.z = clip.w;
  gl_Position = clip;
}
`;

const TRAIL_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vCol;
void main() {
  gl_FragColor = vec4(vCol, 1.0);
}
`;

export interface SkyFrame {
  eye: Vector3;
  dome: Quaternion;
  /** Seconds, already stopped when the scene is still. */
  time: number;
  twinkle: number;
  adapt: number;
  day: number;
  rich: number;
  rainbow: number;
  breath: number;
  /** Device pixels to a CSS pixel, times the scene's own scale. */
  px: number;
  width: number;
  height: number;
  trailMinutes: number;
  dt: number;
  still: boolean;
}

export interface Sky {
  readonly group: Group;
  /** The stars once more, upside down, for the water. The lake draws it where the water is. */
  readonly mirror: Points;
  readonly map: StarMap;
  /** Numbers the water shares, to mirror the same sky. */
  readonly lit: Uniforms;
  update(f: SkyFrame): void;
  setFocus(id: string | null): void;
  setRinging(ringing: Record<string, number>): void;
  /** The way to a star or a figure, in the world, as the dome now stands. */
  direction(id: string, out: Vector3, dome?: Quaternion): Vector3 | null;
  /** The way to the middle of a figure (or to a star, if the id is a star's), for turning the camera to it. */
  middle(id: string, out: Vector3, dome?: Quaternion): Vector3 | null;
  /** Draw the sky into the cube the car reflects. */
  renderEnvironment(renderer: WebGLRenderer): CubeTexture;
  setStarBudget(fraction: number): void;
  /** The skyline the water measured, and how the land is turned, so mirrored stars keep out of the mirrored hills. */
  setMirror(skyline: Texture, yaw: number): void;
  dispose(): void;
}

const ENV_SIZE: Record<Quality, number> = { low: 256, mid: 512, high: 512 };

export function createSky(renderer: WebGLRenderer, shared: Shared, input: SkyMapInput | undefined, quality: Quality): Sky {
  const map = buildStarMap(input, quality);
  const band = bakeBand(renderer, quality);
  const group = new Group();
  group.name = "sky";

  const lit = {
    uBand: { value: band.texture as Texture },
    uAdapt: shared.uAdapt,
    uRich: shared.uRich,
    uBreath: shared.uBreath,
    uRainbow: { value: 0 },
    uBandGain: { value: 0.1 },
    uDust: { value: 0.05 },
    uSkyTime: { value: 0 },
  } satisfies Uniforms;
  const skyBase = {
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
  } satisfies Uniforms;

  /* the dome */
  const box = new BoxGeometry(2, 2, 2);
  const ground = { value: new Color(0.004, 0.005, 0.008) };
  const domeMaterial = new ShaderMaterial({
    vertexShader: DOME_VERTEX,
    fragmentShader: DOME_FRAGMENT,
    uniforms: { ...skyBase, ...lit, uEnv: { value: 0 }, uGround: ground },
    side: BackSide,
    depthWrite: false,
    depthTest: true,
    blending: NoBlending,
  });
  const dome = new Mesh(box, domeMaterial);
  dome.frustumCulled = false;
  dome.renderOrder = 900;
  group.add(dome);

  /* the stars */
  const n = map.stars.length;
  const pos = new Float32Array(n * 3);
  const info = new Float32Array(n * 4);
  const col = new Float32Array(n * 3);
  const brightest = map.stars[0]?.mag ?? 0;
  map.stars.forEach((s, i) => {
    pos.set([s.dir.x, s.dir.y, s.dir.z], i * 3);
    info.set([s.mag, s.phase, i < 4 ? 1 : 0, s.mag === brightest && s.mag < -1 ? 1 : 0], i * 4);
    col.set(s.tint, i * 3);
  });
  const starGeometry = new BufferGeometry();
  starGeometry.setAttribute("position", new BufferAttribute(pos, 3));
  starGeometry.setAttribute("aStar", new BufferAttribute(info, 4));
  starGeometry.setAttribute("aCol", new BufferAttribute(col, 3));
  const starUniforms = {
    uLimit: { value: 3 },
    uPx: { value: 1 },
    uStarTime: { value: 0 },
    uTwinkle: { value: 1 },
    uGain: { value: 1 },
    uRainbow: lit.uRainbow,
    uSoft: { value: 0 },
    uSkyline: { value: null as Texture | null },
    uSkylineOn: { value: 0 },
    uYaw: { value: 0 },
  } satisfies Uniforms;
  const starMaterial = new ShaderMaterial({
    vertexShader: STAR_VERTEX,
    fragmentShader: STAR_FRAGMENT,
    uniforms: { ...starUniforms, uMirror: { value: 1 } },
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
    depthTest: true,
  });
  const stars = new Points(starGeometry, starMaterial);
  stars.frustumCulled = false;
  stars.renderOrder = 910;
  group.add(stars);

  /* the stars again, turned over, for still water: drawn only where the water marked the picture */
  const mirrorGain = { value: 0.7 };
  const mirrorSkyline = { value: null as Texture | null };
  const mirrorYaw = { value: 0 };
  const mirrorMaterial = new ShaderMaterial({
    vertexShader: STAR_VERTEX,
    fragmentShader: STAR_FRAGMENT,
    uniforms: { ...starUniforms, uMirror: { value: -1 }, uGain: mirrorGain, uSoft: { value: 0.12 }, uSkyline: mirrorSkyline, uSkylineOn: { value: 1 }, uYaw: mirrorYaw },
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    stencilWrite: true,
    stencilFunc: EqualStencilFunc,
    stencilRef: 1,
    stencilFail: KeepStencilOp,
    stencilZFail: KeepStencilOp,
    stencilZPass: KeepStencilOp,
  });
  const mirror = new Points(starGeometry, mirrorMaterial);
  mirror.frustumCulled = false;
  mirror.renderOrder = 960;
  mirror.visible = false;

  /* the figures' lines: each a thin strip, so its width is the same on every screen */
  const lineCount = map.figures.reduce((t, f) => t + f.lines.length, 0);
  const lineGeometry = new BufferGeometry();
  const la = new Float32Array(lineCount * 4 * 3);
  const lb = new Float32Array(lineCount * 4 * 3);
  const li = new Float32Array(lineCount * 4 * 4);
  const lidx: number[] = [];
  let lv = 0;
  map.figures.forEach((f, fi) => {
    const total = Math.max(1, f.lines.length);
    f.lines.forEach(([ia, ib], k) => {
      const a0 = map.stars[ia].dir;
      const b0 = map.stars[ib].dir;
      /* stop a little short of each star, so the line never runs into the light */
      const angle = a0.angleTo(b0);
      const gap = Math.min(0.34 * RAD, angle * 0.16) / Math.max(angle, 1e-6);
      const a = a0.clone().lerp(b0, gap).normalize();
      const b = b0.clone().lerp(a0, gap).normalize();
      const base = lv;
      for (const [side, t] of [[-1, 0], [1, 0], [-1, 1], [1, 1]] as const) {
        la.set([a.x, a.y, a.z], lv * 3);
        lb.set([b.x, b.y, b.z], lv * 3);
        li.set([side, t, (k + t) / total, fi], lv * 4);
        lv++;
      }
      lidx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    });
  });
  lineGeometry.setAttribute("position", new BufferAttribute(la, 3));
  lineGeometry.setAttribute("aA", new BufferAttribute(la, 3));
  lineGeometry.setAttribute("aB", new BufferAttribute(lb, 3));
  lineGeometry.setAttribute("aInfo", new BufferAttribute(li, 4));
  lineGeometry.setIndex(lidx);
  const lineRes = { value: new Vector2(1, 1) };
  const lineWidth = { value: 1.6 };
  const trailTurn = { value: 0 };
  const draw = new Array<number>(MAX_FIGURES).fill(0);
  const show = new Array<number>(MAX_FIGURES).fill(0);
  const lineMaterial = new ShaderMaterial({
    vertexShader: LINE_VERTEX,
    fragmentShader: LINE_FRAGMENT,
    uniforms: {
      uRes: lineRes,
      uWidth: lineWidth,
      uDraw: { value: draw },
      uShow: { value: show },
      uLineCol: { value: new Color(0.7, 0.64, 0.52) },
    },
    /* a strip may face either way on the screen, depending on which way its line runs */
    side: DoubleSide,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
    depthTest: true,
  });
  const lines = new Mesh(lineGeometry, lineMaterial);
  lines.frustumCulled = false;
  lines.renderOrder = 905;
  lines.visible = lineCount > 0;
  group.add(lines);

  /* glows: the stars a voice is touching, and the lead star of the figure in focus */
  const glowGeometry = new BufferGeometry();
  const gp = new BufferAttribute(new Float32Array(MAX_GLOWS * 3), 3).setUsage(DynamicDrawUsage);
  const gi = new BufferAttribute(new Float32Array(MAX_GLOWS * 4), 4).setUsage(DynamicDrawUsage);
  const gc = new BufferAttribute(new Float32Array(MAX_GLOWS * 3), 3).setUsage(DynamicDrawUsage);
  glowGeometry.setAttribute("position", gp);
  glowGeometry.setAttribute("aGlow", gi);
  glowGeometry.setAttribute("aCol", gc);
  glowGeometry.setDrawRange(0, 0);
  const glowMaterial = new ShaderMaterial({
    vertexShader: GLOW_VERTEX,
    fragmentShader: GLOW_FRAGMENT,
    uniforms: { uPx: starUniforms.uPx, uStarTime: starUniforms.uStarTime, uTwinkle: starUniforms.uTwinkle },
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
    depthTest: true,
  });
  const glows = new Points(glowGeometry, glowMaterial);
  glows.frustumCulled = false;
  glows.renderOrder = 915;
  group.add(glows);

  /* trails: the brightest stars drawn as arcs about the south pole, for someone who sits a long while */
  const TRAIL_STARS = Math.min(n, quality === "low" ? 900 : 2200);
  const TRAIL_STEPS = 10;
  const tp = new Float32Array(TRAIL_STARS * TRAIL_STEPS * 2 * 3);
  const ti = new Float32Array(TRAIL_STARS * TRAIL_STEPS * 2 * 4);
  const tc = new Float32Array(TRAIL_STARS * TRAIL_STEPS * 2 * 3);
  const ts = new Float32Array(TRAIL_STARS * TRAIL_STEPS * 2);
  let tv = 0;
  for (let i = 0; i < TRAIL_STARS; i++) {
    for (let k = 0; k < TRAIL_STEPS; k++) {
      for (const e of [k, k + 1]) {
        tp.set(pos.subarray(i * 3, i * 3 + 3), tv * 3);
        ti.set(info.subarray(i * 4, i * 4 + 4), tv * 4);
        tc.set(col.subarray(i * 3, i * 3 + 3), tv * 3);
        ts[tv] = e / TRAIL_STEPS;
        tv++;
      }
    }
  }
  const trailGeometry = new BufferGeometry();
  trailGeometry.setAttribute("position", new BufferAttribute(tp, 3));
  trailGeometry.setAttribute("aStar", new BufferAttribute(ti, 4));
  trailGeometry.setAttribute("aCol", new BufferAttribute(tc, 3));
  trailGeometry.setAttribute("aStep", new BufferAttribute(ts, 1));
  const trailMaterial = new ShaderMaterial({
    vertexShader: TRAIL_VERTEX,
    fragmentShader: TRAIL_FRAGMENT,
    uniforms: { uLimit: starUniforms.uLimit, uGain: starUniforms.uGain, uTrail: trailTurn, uPole: { value: SOUTH_POLE.clone() } },
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
    depthTest: true,
  });
  const trails = new LineSegments(trailGeometry, trailMaterial);
  trails.frustumCulled = false;
  trails.renderOrder = 908;
  trails.visible = false;
  group.add(trails);

  /* the cube the car reflects */
  const cube = new WebGLCubeRenderTarget(ENV_SIZE[quality], {
    type: renderer.extensions.has("EXT_color_buffer_float") ? HalfFloatType : UnsignedByteType,
    magFilter: LinearFilter,
    minFilter: LinearFilter,
    generateMipmaps: false,
  });
  const cubeCamera = new CubeCamera(0.1, 100, cube);
  const envScene = new Scene();
  const envDome = new Mesh(
    box,
    new ShaderMaterial({
      vertexShader: DOME_VERTEX,
      fragmentShader: DOME_FRAGMENT,
      uniforms: { ...skyBase, ...lit, uEnv: { value: 1 }, uGround: ground },
      side: BackSide,
      depthWrite: false,
      depthTest: false,
      blending: NoBlending,
    }),
  );
  envDome.frustumCulled = false;
  const envStarUniforms = { ...starUniforms, uPx: { value: 1 }, uGain: { value: 1 }, uSoft: { value: 0.1 }, uMirror: { value: 1 }, uLimit: { value: 4 }, uTwinkle: { value: 0 } };
  const envStars = new Points(
    starGeometry,
    new ShaderMaterial({
      vertexShader: STAR_VERTEX,
      fragmentShader: STAR_FRAGMENT,
      uniforms: envStarUniforms,
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
      depthTest: false,
    }),
  );
  envStars.frustumCulled = false;
  envScene.add(envDome, envStars);

  const domeQuat = new Quaternion();
  const scratch = new Vector3();
  let focus: string | null = null;
  let focusFigure = -1;
  let ringing: Record<string, number> = {};
  let budget = 1;
  let limitNow = 3;

  const applyBudget = () => {
    const full = Math.max(300, Math.round(n * budget));
    starGeometry.setDrawRange(0, full);
  };
  applyBudget();

  function writeGlows() {
    let k = 0;
    const put = (i: number, strength: number, colour: [number, number, number]) => {
      if (k >= MAX_GLOWS || strength <= 0.004) return;
      const s = map.stars[i];
      gp.setXYZ(k, s.dir.x, s.dir.y, s.dir.z);
      gi.setXYZW(k, strength, s.phase, 0, 0);
      gc.setXYZ(k, colour[0], colour[1], colour[2]);
      k++;
    };
    for (const id of Object.keys(ringing)) {
      const i = map.index.get(id);
      if (i === undefined) continue;
      const t = map.stars[i].tint;
      put(i, clamp01(ringing[id]), [0.55 + 0.45 * t[0], 0.5 + 0.4 * t[1], 0.42 + 0.4 * t[2]]);
    }
    if (focus !== null) {
      const i = map.index.get(focus);
      if (i !== undefined) put(i, 0.5, [1.0, 0.86, 0.62]);
    }
    glowGeometry.setDrawRange(0, k);
    gp.needsUpdate = true;
    gi.needsUpdate = true;
    gc.needsUpdate = true;
  }

  return {
    group,
    mirror,
    map,
    lit,
    update(f) {
      domeQuat.copy(f.dome);
      for (const o of [dome, stars, lines, glows, trails, mirror]) {
        o.position.copy(f.eye);
        o.quaternion.copy(f.dome);
      }
      const night = 1 - f.day;
      /* what the car's underside mirrors: dark ground by night, dewy grey-green by day */
      ground.value.setRGB(0.004 + 0.1 * f.day, 0.005 + 0.125 * f.day, 0.008 + 0.125 * f.day);
      /* how faint a star may be and still be seen: a few dozen at first, thousands in the end */
      limitNow = (2.05 + 5.9 * Math.pow(f.adapt, 0.8)) * night + 0.4 * f.day;
      starUniforms.uLimit.value = limitNow;
      starUniforms.uPx.value = f.px;
      starUniforms.uStarTime.value = f.time;
      starUniforms.uTwinkle.value = f.twinkle;
      starUniforms.uGain.value = (0.9 + 0.2 * f.adapt + 0.04 * f.breath) * (1 - 0.72 * f.day) * (0.92 + 0.16 * f.rich);
      mirrorGain.value = starUniforms.uGain.value * 0.66;
      lit.uRainbow.value = f.rainbow;
      lit.uSkyTime.value = f.time;
      lit.uBandGain.value = 0.085 + 0.045 * f.rich;
      lit.uDust.value = (0.035 + 0.02 * f.rich) * Math.min(1.6, f.px);
      lineRes.value.set(f.width, f.height);
      lineWidth.value = 1.15 * f.px;
      /* the lines of the figure in focus draw themselves, one after another; the rest let go */
      for (let i = 0; i < Math.min(MAX_FIGURES, map.figures.length); i++) {
        const on = i === focusFigure;
        const count = Math.max(1, map.figures[i].lines.length);
        if (f.still) {
          draw[i] = on ? 1 : 0;
          show[i] = on ? 1 : 0;
        } else {
          if (on) {
            show[i] = Math.min(1, show[i] + f.dt * 4);
            draw[i] = Math.min(1, draw[i] + (f.dt / 0.2) / count);
          } else {
            show[i] = Math.max(0, show[i] - f.dt * 1.6);
            if (show[i] <= 0) draw[i] = 0;
          }
        }
      }
      trails.visible = f.trailMinutes > 0.01 && night > 0.05;
      trailTurn.value = Math.min(f.trailMinutes, 240) * 0.25 * RAD;
    },
    setFocus(id) {
      if (id === focus) return;
      focus = id;
      focusFigure = -1;
      if (id !== null) {
        const byKey = map.figures.findIndex((g) => g.key === id);
        if (byKey >= 0) focusFigure = byKey;
        else {
          const i = map.index.get(id);
          if (i !== undefined) focusFigure = map.figureOf.get(i) ?? -1;
        }
        if (focusFigure >= 0 && focusFigure < MAX_FIGURES) draw[focusFigure] = 0;
      }
      writeGlows();
    },
    setRinging(next) {
      ringing = next;
      writeGlows();
    },
    direction(id, out, dome) {
      const i = map.index.get(id);
      if (i === undefined) return null;
      return out.copy(map.stars[i].dir).applyQuaternion(dome ?? domeQuat);
    },
    middle(id, out, dome) {
      const figure = map.figures.find((g) => g.key === id);
      if (!figure || figure.stars.length === 0) return this.direction(id, out, dome);
      out.set(0, 0, 0);
      for (const i of figure.stars) out.add(map.stars[i].dir);
      return out.normalize().applyQuaternion(dome ?? domeQuat);
    },
    renderEnvironment(r) {
      envDome.quaternion.copy(domeQuat);
      envStars.quaternion.copy(domeQuat);
      envDome.position.set(0, 0, 0);
      envStars.position.set(0, 0, 0);
      envStarUniforms.uLimit.value = Math.min(limitNow, 3.8);
      envStarUniforms.uGain.value = starUniforms.uGain.value * 0.55;
      envStarUniforms.uStarTime.value = 0;
      const range = starGeometry.drawRange.count;
      starGeometry.setDrawRange(0, Math.min(n, 2400));
      cubeCamera.update(r, envScene);
      starGeometry.setDrawRange(0, range);
      cube.texture.needsPMREMUpdate = true;
      return cube.texture;
    },
    setStarBudget(fraction) {
      budget = fraction;
      applyBudget();
    },
    setMirror(skyline, yaw) {
      mirrorSkyline.value = skyline;
      mirrorYaw.value = yaw;
    },
    dispose() {
      band.dispose();
      cube.dispose();
      box.dispose();
      starGeometry.dispose();
      lineGeometry.dispose();
      glowGeometry.dispose();
      trailGeometry.dispose();
      for (const m of [domeMaterial, starMaterial, mirrorMaterial, lineMaterial, glowMaterial, trailMaterial, envDome.material as ShaderMaterial, envStars.material as ShaderMaterial]) m.dispose();
      scratch.set(0, 0, 0);
    },
  };
}

/** The rotation that turns the dome so the world sees the sky a given way; kept here so the same sums serve the water. */
export function domeInverse(q: Quaternion, out: Matrix3): Matrix3 {
  const m = new Matrix4().makeRotationFromQuaternion(q.clone().invert());
  return out.setFromMatrix4(m);
}
